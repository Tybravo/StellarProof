import { z } from "zod";

const githubRelease = z.object({
  tag_name: z.string(),
  name: z.string().nullable(),
  body: z.string().nullable(),
  published_at: z.iso.datetime({ offset: true }).nullable(),
  draft: z.boolean(),
});

export async function GET() {
  try {
    const response = await fetch(
      "https://api.github.com/repos/Tybravo/StellarProof/releases?per_page=100",
      {
        headers: { Accept: "application/vnd.github+json" },
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!response.ok) throw new Error("Release feed unavailable");
    const published = z.array(githubRelease).parse(await response.json());
    const releases = published.flatMap((release) =>
      !release.draft && release.published_at && /^sdk[-/@]v?\d/i.test(release.tag_name)
        ? [{
            version: release.tag_name,
            title: release.name || release.tag_name,
            notes: release.body ?? "",
            publishedAt: release.published_at,
          }]
        : [],
    ).sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    return Response.json({ releases });
  } catch {
    return Response.json({ message: "SDK release history is unavailable." }, { status: 502 });
  }
}
