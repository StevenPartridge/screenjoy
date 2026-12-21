import { ScreensaverDemo } from "./screensaver-demo";
import { gallerySelection } from "./gallery";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(key, value);
  }
  return <ScreensaverDemo initial={gallerySelection(params)} />;
}
