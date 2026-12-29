// Avisos push (Web Push con VAPID) y schedules de los mazos programados.
//
// Claves VAPID: las genera esta Lambda la primera vez que hacen falta y las guarda en SSM Parameter
// Store como SecureString. La privada nunca sale de AWS (ni en git, ni en el estado de Terraform,
// ni en variables del build); el frontend pide la pública a GET /push/key.
import {
  ConflictException,
  CreateScheduleCommand,
  DeleteScheduleCommand,
  ResourceNotFoundException,
  SchedulerClient,
  UpdateScheduleCommand,
  type CreateScheduleCommandInput,
} from '@aws-sdk/client-scheduler'
import { GetParameterCommand, ParameterAlreadyExists, ParameterNotFound, PutParameterCommand, SSMClient } from '@aws-sdk/client-ssm'
import { GetCommand, PutCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb'
import { generateVAPIDKeys, sendNotification } from 'web-push'
import { coupleKvKey, coupleMetaKey } from './coupleCore.ts'
import {
  addSub,
  atExpression,
  isGone,
  releaseNotice,
  removeSubs,
  scheduleName,
  userPushKey,
  type CardReleaseEvent,
  type PushSub,
} from './pushCore.ts'

const VAPID_PARAM = process.env.VAPID_PARAM ?? '/sintonia/vapid'
const VAPID_SUBJECT = process.env.VAPID_SUBJECT ?? 'https://franciscovasquez.github.io/Sintonia/'
const SCHEDULE_GROUP = process.env.SCHEDULE_GROUP ?? 'sintonia-cards'
const SCHEDULER_ROLE_ARN = process.env.SCHEDULER_ROLE_ARN ?? ''

const ssm = new SSMClient({})
const scheduler = new SchedulerClient({})

interface Vapid {
  publicKey: string
  privateKey: string
}
let vapid: Promise<Vapid> | undefined

async function loadVapid(): Promise<Vapid> {
  const read = async () => {
    const { Parameter } = await ssm.send(new GetParameterCommand({ Name: VAPID_PARAM, WithDecryption: true }))
    return JSON.parse(Parameter!.Value!) as Vapid
  }
  try {
    return await read()
  } catch (err) {
    if (!(err instanceof ParameterNotFound)) throw err
  }
  // Primera vez: se crea sin sobrescribir; si otra invocación se adelantó, se usa la suya.
  const keys = generateVAPIDKeys()
  try {
    await ssm.send(
      new PutParameterCommand({
        Name: VAPID_PARAM,
        Type: 'SecureString',
        Value: JSON.stringify(keys),
        Overwrite: false,
        Description: 'Claves VAPID de Sintonía (Web Push). Las crea la Lambda; no editar.',
        Tags: [{ Key: 'project', Value: 'sintonia' }],
      }),
    )
    return keys
  } catch (err) {
    if (err instanceof ParameterAlreadyExists) return read()
    throw err
  }
}

/** En caché mientras viva el contenedor de la Lambda. */
function getVapid(): Promise<Vapid> {
  vapid ??= loadVapid().catch((err) => {
    vapid = undefined
    throw err
  })
  return vapid
}

export async function publicKey(): Promise<string> {
  return (await getVapid()).publicKey
}

// ── Suscripciones ────────────────────────────────────────────────────────────

async function subsOf(db: DynamoDBDocumentClient, table: string, sub: string): Promise<PushSub[]> {
  const { Item } = await db.send(new GetCommand({ TableName: table, Key: userPushKey(sub) }))
  return (Item?.subs as PushSub[] | undefined) ?? []
}

async function saveSubs(db: DynamoDBDocumentClient, table: string, sub: string, subs: PushSub[]) {
  await db.send(
    new PutCommand({ TableName: table, Item: { ...userPushKey(sub), subs, updatedAt: new Date().toISOString() } }),
  )
}

export async function subscribe(db: DynamoDBDocumentClient, table: string, sub: string, s: Omit<PushSub, 'at'>) {
  await saveSubs(db, table, sub, addSub(await subsOf(db, table, sub), s, new Date()))
}

export async function unsubscribe(db: DynamoDBDocumentClient, table: string, sub: string, endpoint: string) {
  const subs = await subsOf(db, table, sub)
  const next = removeSubs(subs, [endpoint])
  if (next.length !== subs.length) await saveSubs(db, table, sub, next)
}

// ── Schedules de tarjetas ────────────────────────────────────────────────────

export async function scheduleCard(
  coupleId: string,
  cardId: string,
  senderSub: string,
  at: Date,
  targetArn: string,
): Promise<void> {
  const input: CardReleaseEvent = { type: 'card-release', coupleId, cardId, senderSub }
  const params: CreateScheduleCommandInput = {
    Name: scheduleName(coupleId, cardId),
    GroupName: SCHEDULE_GROUP,
    ScheduleExpression: atExpression(at),
    ScheduleExpressionTimezone: 'UTC',
    FlexibleTimeWindow: { Mode: 'OFF' },
    ActionAfterCompletion: 'DELETE', // se borra solo al dispararse: no se acumulan
    State: 'ENABLED',
    Target: {
      Arn: targetArn,
      RoleArn: SCHEDULER_ROLE_ARN,
      Input: JSON.stringify(input),
      RetryPolicy: { MaximumRetryAttempts: 3, MaximumEventAgeInSeconds: 3600 },
    },
  }
  try {
    await scheduler.send(new CreateScheduleCommand(params))
  } catch (err) {
    if (!(err instanceof ConflictException)) throw err
    await scheduler.send(new UpdateScheduleCommand(params)) // la tarjeta cambió de hora
  }
}

export async function unscheduleCard(coupleId: string, cardId: string): Promise<void> {
  try {
    await scheduler.send(new DeleteScheduleCommand({ Name: scheduleName(coupleId, cardId), GroupName: SCHEDULE_GROUP }))
  } catch (err) {
    if (!(err instanceof ResourceNotFoundException)) throw err // ya disparado o nunca programado
  }
}

// ── Disparo ──────────────────────────────────────────────────────────────────

/** Lo invoca Scheduler a la hora de la tarjeta: avisa a la pareja de quien la programó. */
export async function releaseCard(db: DynamoDBDocumentClient, table: string, ev: CardReleaseEvent) {
  const [cards, names, meta] = await Promise.all(
    [coupleKvKey(ev.coupleId, 'cards'), coupleKvKey(ev.coupleId, 'couple'), coupleMetaKey(ev.coupleId)].map((Key) =>
      db.send(new GetCommand({ TableName: table, Key })).then((r) => r.Item),
    ),
  )
  const notice = releaseNotice(cards?.data as string | undefined, names?.data as string | undefined, ev.cardId)
  const members = (meta?.members as string[] | undefined) ?? []
  // Si quien la programó ya no está en esta pareja, no se avisa a nadie.
  if (!notice || !members.includes(ev.senderSub)) return { sent: 0, skipped: true }

  const { publicKey, privateKey } = await getVapid()
  const payload = JSON.stringify(notice)
  let sent = 0
  for (const sub of members.filter((m) => m !== ev.senderSub)) {
    const subs = await subsOf(db, table, sub)
    const gone: string[] = []
    await Promise.all(
      subs.map(async (s) => {
        try {
          await sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, {
            vapidDetails: { subject: VAPID_SUBJECT, publicKey, privateKey },
            TTL: 86_400, // si el móvil está apagado, el aviso espera hasta un día
            urgency: 'normal',
            timeout: 4000,
          })
          sent++
        } catch (err) {
          const status = (err as { statusCode?: number }).statusCode
          if (isGone(status)) gone.push(s.endpoint)
          // Nunca registrar endpoints ni contenido.
          else console.warn(JSON.stringify({ msg: 'push failed', status: status ?? (err as Error).name }))
        }
      }),
    )
    if (gone.length) await saveSubs(db, table, sub, removeSubs(await subsOf(db, table, sub), gone))
  }
  return { sent, skipped: false }
}
