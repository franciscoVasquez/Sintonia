// Lambda GET/PUT/DELETE /kv/{key} detrás de API Gateway (HTTP API) con autorizador JWT de Cognito.
// Contrato que espera ApiStore (src/store/store.ts): GET → 200 JSON | 404, PUT/DELETE → 204.
import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DeleteCommand, DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb'
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda'
import { checkBody, itemKey, parseKey } from './kvCore.ts'

const TABLE = process.env.TABLE_NAME!
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}))

const json = (statusCode: number, body?: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: body === undefined ? undefined : { 'content-type': 'application/json' },
  body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
})

export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  const sub = event.requestContext.authorizer?.jwt?.claims?.sub
  if (typeof sub !== 'string' || sub === '') return json(401, { message: 'No autorizado' })

  const key = parseKey(event.pathParameters?.key)
  if (!key) return json(400, { message: 'Clave no válida' })

  const Key = itemKey(sub, key)
  const method = event.requestContext.http.method

  try {
    switch (method) {
      case 'GET': {
        const { Item } = await db.send(new GetCommand({ TableName: TABLE, Key }))
        return Item ? json(200, Item.data as string) : json(404)
      }
      case 'PUT': {
        const body = checkBody(event.body, event.isBase64Encoded)
        if (!body.ok) return json(body.status, { message: body.message })
        await db.send(
          new PutCommand({
            TableName: TABLE,
            Item: { ...Key, data: body.json, updatedAt: new Date().toISOString() },
          }),
        )
        return json(204)
      }
      case 'DELETE':
        await db.send(new DeleteCommand({ TableName: TABLE, Key }))
        return json(204)
      default:
        return json(405, { message: 'Método no permitido' })
    }
  } catch (err) {
    // Nunca registrar el cuerpo: son datos íntimos.
    console.error(JSON.stringify({ msg: 'kv error', method, error: (err as Error).name }))
    return json(500, { message: 'Error interno' })
  }
}
