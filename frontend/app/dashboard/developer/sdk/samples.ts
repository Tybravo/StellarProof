import Prism from "prismjs";
import "prismjs/components/prism-typescript";
import "prismjs/components/prism-python";
import "prismjs/components/prism-go";

export const languages = [
  { id: "javascript", label: "JavaScript" },
  { id: "typescript", label: "TypeScript" },
  { id: "python", label: "Python" },
  { id: "go", label: "Go" },
] as const;

export type Language = (typeof languages)[number]["id"];

const javascript = [
  'const base = process.env.STELLARPROOF_API_URL;',
  'const key = process.env.STELLARPROOF_API_KEY;',
  'if (!base || !key) throw new Error("Set both StellarProof environment variables");',
  '',
  'const response = await fetch(new URL("/api/v1/developer/sdk/rate-limit", base), {',
  '  headers: { "X-Api-Key": key },',
  '  redirect: "error",',
  '});',
  'if (!response.ok) throw new Error("Request failed: " + response.status);',
];

export const samples: Record<Language, string> = {
  javascript: [...javascript, 'console.log((await response.json()).data);'].join("\n"),
  typescript: [
    'type RateLimit = { limit: number | null; remaining: number | null; resetSeconds: number | null };',
    '',
    ...javascript,
    'const { data }: { data: RateLimit } = await response.json();',
    'console.log(data);',
  ].join("\n"),
  python: [
    'import json',
    'import os',
    'from urllib.request import HTTPRedirectHandler, Request, build_opener',
    '',
    'base = os.environ["STELLARPROOF_API_URL"].rstrip("/")',
    'key = os.environ["STELLARPROOF_API_KEY"]',
    'request = Request(base + "/api/v1/developer/sdk/rate-limit",',
    '                  headers={"X-Api-Key": key})',
    '',
    'class NoRedirect(HTTPRedirectHandler):',
    '    def redirect_request(self, req, fp, code, msg, headers, newurl):',
    '        return None',
    '',
    'with build_opener(NoRedirect).open(request, timeout=10) as response:',
    '    print(json.load(response)["data"])',
  ].join("\n"),
  go: [
    'package main',
    '',
    'import (',
    '    "fmt"',
    '    "io"',
    '    "log"',
    '    "net/http"',
    '    "os"',
    '    "strings"',
    '    "time"',
    ')',
    '',
    'func main() {',
    '    base := strings.TrimRight(os.Getenv("STELLARPROOF_API_URL"), "/")',
    '    key := os.Getenv("STELLARPROOF_API_KEY")',
    '    if base == "" || key == "" { log.Fatal("Set both StellarProof environment variables") }',
    '    req, err := http.NewRequest(http.MethodGet, base + "/api/v1/developer/sdk/rate-limit", nil)',
    '    if err != nil { log.Fatal(err) }',
    '    req.Header.Set("X-Api-Key", key)',
    '    client := &http.Client{',
    '        Timeout: 10 * time.Second,',
    '        CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },',
    '    }',
    '    res, err := client.Do(req)',
    '    if err != nil { log.Fatal(err) }',
    '    defer res.Body.Close()',
    '    if res.StatusCode != http.StatusOK { log.Fatal(res.Status) }',
    '    body, err := io.ReadAll(res.Body)',
    '    if err != nil { log.Fatal(err) }',
    '    fmt.Println(string(body))',
    '}',
  ].join("\n"),
};

// Prism receives only the fixed examples above. User credentials never enter the highlighter.
export function highlightSample(language: Language): string {
  return Prism.highlight(samples[language], Prism.languages[language], language);
}
