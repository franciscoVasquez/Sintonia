// Lambda única detrás de API Gateway (HTTP API) con autorizador JWT de Cognito.
//   GET/PUT/DELETE /kv/{key}         datos del usuario       (contrato de ApiStore)
//   GET/PUT/DELETE /couple/kv/{key}  datos de la pareja      (mismo contrato)
//   GET  /couple                     ¿tengo pareja? → { coupleId, members, code? } | 404
//   POST /couples                    crea la pareja y su código de invitación (idempotente)
//   POST /couples/join { code }      se une a la pareja del código
//   GET  /couple/matrix              ¿quién ha respondido la Matriz? (nunca el contenido)
//   PUT  /couple/matrix { positives } mis Sí/Curioso; si ya respondieron los dos, actualiza el muro
//   GET  /push/key                   clave pública VAPID para suscribirse a avisos
//   PUT/DELETE /me/push              guarda / quita la suscripción push de este dispositivo
//   POST/DELETE /couple/cards/{id}/schedule  programa / anula el aviso de una tarjeta del mazo
// Además la invoca EventBridge Scheduler con un CardReleaseEvent (sin routeKey) a la hora de cada tarjeta.
// La identidad sale SIEMPRE del `sub` del JWT; nunca de la URL ni del cuerpo.
import { randomBytes, randomUUID } from 'node:crypto'
import { DynamoDBClient, TransactionCanceledException } from '@aws-sdk/client-dynamodb'
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb'
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2, Context } from 'aws-lambda'
import { checkBody, itemKey, parseKey } from './kvCore.ts'
import {
  MAX_MEMBERS,
  codeKey,
  codeTtl,
  coupleKvKey,
  coupleMetaKey,
  coupleView,
  newCode,
  normalizeCode,
  userCoupleKey,
} from './coupleCore.ts'
import { parsePositives, userMatrixKey, wall } from './matrixCore.ts'
import { isCardRelease, parseCardId, parseSubscription, releaseTime } from './pushCore.ts'
import { publicKey, releaseCard, scheduleCard, subscribe, unscheduleCard, unsubscribe } from './push.ts'

const TABLE = process.env.TABLE_NAME!
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}))

type Res = APIGatewayProxyResultV2
type Ev = APIGatewayProxyEventV2WithJWTAuthorizer

const json = (statusCode: number, body?: unknown): Res => ({
  statusCode,
  headers: body === undefined ? undefined : { 'content-type': 'application/json' },
  body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
})

async function myCoupleId(sub: string): Promise<string | undefined> {
  const { Item } = await db.send(new GetCommand({ TableName: TABLE, Key: userCoupleKey(sub) }))
  return Item?.coupleId as string | undefined
}

async function getCouple(sub: string): Promise<Res> {
  const coupleId = await myCoupleId(sub)
  if (!coupleId) return json(404, { message: 'Sin pareja' })
  const { Item } = await db.send(new GetCommand({ TableName: TABLE, Key: coupleMetaKey(coupleId) }))
  return json(200, coupleView(coupleId, Item))
}

async function createCouple(sub: string): Promise<Res> {
  if (await myCoupleId(sub)) return getCouple(sub) // ya tiene: no crea otra
  const coupleId = randomUUID()
  const now = new Date()
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = newCode((n) => randomBytes(n))
    try {
      await db.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Put: {
                TableName: TABLE,
                Item: { ...userCoupleKey(sub), coupleId },
                ConditionExpression: 'attribute_not_exists(pk)',
              },
            },
            {
              Put: {
                TableName: TABLE,
                Item: { ...coupleMetaKey(coupleId), members: [sub], code, createdAt: now.toISOString() },
                ConditionExpression: 'attribute_not_exists(pk)',
              },
            },
            {
              Put: {
                TableName: TABLE,
                Item: { ...codeKey(code), coupleId, ttl: codeTtl(now) },
                ConditionExpression: 'attribute_not_exists(pk)',
              },
            },
          ],
        }),
      )
      return json(201, coupleView(coupleId, { members: [sub], code }))
    } catch (err) {
      if (!(err instanceof TransactionCanceledException)) throw err
      const reasons = err.CancellationReasons ?? []
      if (reasons[0]?.Code === 'ConditionalCheckFailed') return getCouple(sub) // otra petición se adelantó
      // si no, el código ya existía: probar con otro
    }
  }
  return json(503, { message: 'Inténtalo de nuevo' })
}

async function joinCouple(sub: string, body: string | undefined, isBase64: boolean): Promise<Res> {
  const parsed = checkBody(body, isBase64)
  if (!parsed.ok) return json(parsed.status, { message: parsed.message })
  const code = normalizeCode((JSON.parse(parsed.json) as { code?: unknown }).code)
  if (!code) return json(400, { message: 'Código no válido' })

  const mine = await myCoupleId(sub)
  const { Item: invite } = await db.send(new GetCommand({ TableName: TABLE, Key: codeKey(code) }))
  // El TTL de DynamoDB borra con retraso: comprobar también la fecha.
  if (!invite || (invite.ttl as number) * 1000 < Date.now()) return json(404, { message: 'Código no válido o caducado' })
  const coupleId = invite.coupleId as string
  if (mine === coupleId) return getCouple(sub) // es su propio código
  if (mine) return json(409, { message: 'Ya tienes pareja en Sintonía' })

  try {
    await db.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: TABLE,
              Key: coupleMetaKey(coupleId),
              UpdateExpression: 'SET members = list_append(members, :me) REMOVE code',
              ConditionExpression: 'size(members) < :max AND code = :code',
              ExpressionAttributeValues: { ':me': [sub], ':max': MAX_MEMBERS, ':code': code },
            },
          },
          {
            Put: {
              TableName: TABLE,
              Item: { ...userCoupleKey(sub), coupleId },
              ConditionExpression: 'attribute_not_exists(pk)',
            },
          },
          { Delete: { TableName: TABLE, Key: codeKey(code), ConditionExpression: 'attribute_exists(pk)' } },
        ],
      }),
    )
  } catch (err) {
    if (err instanceof TransactionCanceledException) return json(409, { message: 'Ese código ya se ha usado' })
    throw err
  }
  return getCouple(sub)
}

/** Miembros de mi pareja: yo y, si ya se unió, el otro. */
async function members(coupleId: string): Promise<string[]> {
  const { Item } = await db.send(new GetCommand({ TableName: TABLE, Key: coupleMetaKey(coupleId) }))
  return (Item?.members as string[] | undefined) ?? []
}

async function matrixOf(sub: string, coupleId: string): Promise<string[] | undefined> {
  const { Item } = await db.send(new GetCommand({ TableName: TABLE, Key: userMatrixKey(sub) }))
  // Respuestas de otra pareja anterior no cuentan.
  return Item && Item.coupleId === coupleId ? (Item.positives as string[]) : undefined
}

async function matrixStatus(sub: string, coupleId: string) {
  const partner = (await members(coupleId)).find((m) => m !== sub)
  const mine = await matrixOf(sub, coupleId)
  const theirs = partner ? await matrixOf(partner, coupleId) : undefined
  return { mine, theirs, status: { mineSubmitted: !!mine, partnerSubmitted: !!theirs, partnerJoined: !!partner } }
}

async function putMatrix(sub: string, coupleId: string, ev: Ev): Promise<Res> {
  const body = checkBody(ev.body, ev.isBase64Encoded)
  if (!body.ok) return json(body.status, { message: body.message })
  const parsed = parsePositives(JSON.parse(body.json))
  if (!parsed.ok) return json(400, { message: parsed.message })

  const now = new Date()
  await db.send(
    new PutCommand({
      TableName: TABLE,
      Item: { ...userMatrixKey(sub), coupleId, positives: parsed.positives, updatedAt: now.toISOString() },
    }),
  )
  const { theirs, status } = await matrixStatus(sub, coupleId)
  if (!theirs) return json(200, status)

  // Los dos han respondido: solo la intersección llega al muro compartido (clave `matches`).
  const w = wall(parsed.positives, theirs, now)
  await db.send(
    new PutCommand({
      TableName: TABLE,
      Item: { ...coupleKvKey(coupleId, 'matches'), data: JSON.stringify(w), updatedAt: now.toISOString() },
    }),
  )
  return json(200, { ...status, matches: w })
}

async function kv(method: string, Key: { pk: string; sk: string }, ev: Ev): Promise<Res> {
  switch (method) {
    case 'GET': {
      const { Item } = await db.send(new GetCommand({ TableName: TABLE, Key }))
      return Item ? json(200, Item.data as string) : json(404)
    }
    case 'PUT': {
      const body = checkBody(ev.body, ev.isBase64Encoded)
      if (!body.ok) return json(body.status, { message: body.message })
      await db.send(
        new PutCommand({ TableName: TABLE, Item: { ...Key, data: body.json, updatedAt: new Date().toISOString() } }),
      )
      return json(204)
    }
    case 'DELETE':
      await db.send(new DeleteCommand({ TableName: TABLE, Key }))
      return json(204)
    default:
      return json(405, { message: 'Método no permitido' })
  }
}

/** Cuerpo JSON ya validado, o la respuesta de error. */
function bodyOf(ev: Ev): { ok: true; value: unknown } | { ok: false; res: Res } {
  const body = checkBody(ev.body, ev.isBase64Encoded)
  return body.ok ? { ok: true, value: JSON.parse(body.json) } : { ok: false, res: json(body.status, { message: body.message }) }
}

async function mePush(sub: string, method: string, ev: Ev): Promise<Res> {
  const body = bodyOf(ev)
  if (!body.ok) return body.res
  if (method === 'DELETE') {
    const endpoint = (body.value as { endpoint?: unknown } | null)?.endpoint
    if (typeof endpoint !== 'string') return json(400, { message: 'Falta el dispositivo' })
    await unsubscribe(db, TABLE, sub, endpoint)
    return json(204)
  }
  const parsed = parseSubscription(body.value)
  if (!parsed.ok) return json(400, { message: parsed.message })
  await subscribe(db, TABLE, sub, parsed.sub)
  return json(204)
}

async function cardSchedule(sub: string, coupleId: string, method: string, ev: Ev, selfArn: string): Promise<Res> {
  const cardId = parseCardId(ev.pathParameters?.id)
  if (!cardId) return json(400, { message: 'Tarjeta no válida' })
  if (method === 'DELETE') {
    await unscheduleCard(coupleId, cardId)
    return json(204)
  }
  const body = bodyOf(ev)
  if (!body.ok) return body.res
  const when = releaseTime(body.value, new Date())
  if (!when.ok) return json(400, { message: when.message })
  if (when.at) await scheduleCard(coupleId, cardId, sub, when.at, selfArn)
  return json(200, { scheduled: when.at?.toISOString() ?? null })
}

export async function handler(event: Ev | unknown, context?: Context): Promise<Res | object> {
  // Disparo de EventBridge Scheduler (no pasa por API Gateway ni lleva JWT).
  if (isCardRelease(event)) {
    try {
      return await releaseCard(db, TABLE, event)
    } catch (err) {
      console.error(JSON.stringify({ msg: 'release error', error: (err as Error).name }))
      throw err // Scheduler reintenta
    }
  }
  return http(event as Ev, context)
}

async function http(event: Ev, context?: Context): Promise<Res> {
  const sub = event.requestContext.authorizer?.jwt?.claims?.sub
  if (typeof sub !== 'string' || sub === '') return json(401, { message: 'No autorizado' })

  const method = event.requestContext.http.method
  const route = event.routeKey.split(' ')[1] ?? ''

  try {
    switch (route) {
      case '/kv/{key}': {
        const key = parseKey(event.pathParameters?.key)
        if (!key) return json(400, { message: 'Clave no válida' })
        return await kv(method, itemKey(sub, key), event)
      }
      case '/couple/kv/{key}': {
        const key = parseKey(event.pathParameters?.key)
        if (!key) return json(400, { message: 'Clave no válida' })
        const coupleId = await myCoupleId(sub)
        if (!coupleId) return json(409, { message: 'Sin pareja' })
        return await kv(method, coupleKvKey(coupleId, key), event)
      }
      case '/couple/matrix': {
        const coupleId = await myCoupleId(sub)
        if (!coupleId) return json(409, { message: 'Sin pareja' })
        if (method === 'PUT') return await putMatrix(sub, coupleId, event)
        return json(200, (await matrixStatus(sub, coupleId)).status)
      }
      case '/push/key':
        return json(200, { publicKey: await publicKey() })
      case '/me/push':
        return await mePush(sub, method, event)
      case '/couple/cards/{id}/schedule': {
        const coupleId = await myCoupleId(sub)
        if (!coupleId) return json(409, { message: 'Sin pareja' })
        return await cardSchedule(sub, coupleId, method, event, context?.invokedFunctionArn ?? '')
      }
      case '/couple':
        return await getCouple(sub)
      case '/couples':
        return await createCouple(sub)
      case '/couples/join':
        return await joinCouple(sub, event.body, event.isBase64Encoded)
      default:
        return json(404, { message: 'Ruta no encontrada' })
    }
  } catch (err) {
    // Nunca registrar cuerpos ni claves: son datos íntimos.
    console.error(JSON.stringify({ msg: 'api error', route, method, error: (err as Error).name }))
    return json(500, { message: 'Error interno' })
  }
}
