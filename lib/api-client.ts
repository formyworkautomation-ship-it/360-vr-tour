export async function postApi(
  endpoint: string,
  body: Record<string, unknown>,
): Promise<{ success: boolean; error?: string }> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}
