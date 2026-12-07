import { ApkBuilder } from "@/components/build/ApkBuilder";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function BuildPage() {
  const settings = await getSettings();
  return <ApkBuilder settings={settings} />;
}
