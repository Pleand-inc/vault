import type { OpenVault } from "chrome-vault/src/connection";
import { importDek, open, seal } from "chrome-vault/src/crypto";
import { z } from "chrome-vault/src/schemas";

const record = z.object({
  box: z.object({ iv: z.string(), ct: z.string() }),
});

export interface PlaceOfAnItem {
  name: string;
  boundTo: string;
}

export async function sealedItemOf<Form extends z.ZodType>(
  holder: OpenVault,
  { name, boundTo }: PlaceOfAnItem,
  form: Form,
) {
  const { [name]: stored } = await holder.storage.get(name);
  const read = record.safeParse(stored);
  if (!read.success) return null;
  try {
    const opened = await open(
      await importDek(holder.keyOfTheFile),
      read.data.box,
      boundTo,
    );
    const kept = form.safeParse(JSON.parse(new TextDecoder().decode(opened)));
    return kept.success ? kept.data : null;
  } catch {
    return null;
  }
}

export async function keepASealedItem(
  holder: OpenVault,
  { name, boundTo }: PlaceOfAnItem,
  text: string,
) {
  await holder.storage.set({
    [name]: {
      box: await seal(
        await importDek(holder.keyOfTheFile),
        new TextEncoder().encode(text),
        boundTo,
      ),
    } satisfies z.infer<typeof record>,
  });
}
