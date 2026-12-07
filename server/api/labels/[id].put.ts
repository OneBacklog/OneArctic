import { getDb, schema } from '../../utils/db'
import { eq } from 'drizzle-orm'
import { labelInputSchema } from '#shared/schemas/labels'
import { realtimeBus } from '../../utils/realtime'
import { assertLabelNameAvailable, requireLabel } from '../../utils/guards'
import { readBodyAs } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const { name } = await readBodyAs(event, labelInputSchema)
  const label = await requireLabel(event)
  await assertLabelNameAvailable(name, label.id)

  const updated = await getDb()
    .update(schema.labels)
    .set({ name })
    .where(eq(schema.labels.id, label.id))
    .returning()
    .get()
  realtimeBus.publish({ type: 'label.updated', data: { resource: 'labels', label: updated } })
  return updated
})
