import { z } from "zod";

const documentSchema = z.looseObject({
  openapi: z.string().regex(/^3\.\d+\.\d+(?:[-+].+)?$/),
  info: z.looseObject({ title: z.string().min(1), version: z.string().min(1) }),
  paths: z.record(z.string(), z.looseObject({})),
  servers: z.array(z.looseObject({ url: z.string().min(1) })).optional(),
});

export type OpenApiDocument = z.infer<typeof documentSchema>;

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/+$/, "");
export const specUrl = apiBaseUrl + "/api-docs.json";

export async function loadOpenApiDocument(signal: AbortSignal): Promise<OpenApiDocument> {
  const response = await fetch(specUrl, { signal });
  if (!response.ok) throw new Error("The API specification could not be loaded.");
  const parsed = documentSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new Error("The server returned an invalid OpenAPI document.");

  const spec = parsed.data;
  // Swagger receives a document object, so give its default server the API
  // origin instead of letting it resolve against the Next.js dashboard.
  const documentUrl = response.url || specUrl;
  const servers = spec.servers?.length ? spec.servers : [{ url: "/" }];
  return {
    ...spec,
    servers: servers.map((server) => ({
      ...server,
      url: /^[a-z][a-z\d+.-]*:/i.test(server.url)
        ? server.url
        : new URL(server.url, documentUrl).href.replace(/%7B/gi, "{").replace(/%7D/gi, "}"),
    })),
  };
}
