export default async () => {
  const url = process.env.REACT_APP_SUPABASE_URL;
  const key = process.env.REACT_APP_SUPABASE_ANON_KEY;

  const res = await fetch(`${url}/rest/v1/inventory?select=*&limit=1`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });

  if (!res.ok) {
    throw new Error(`Supabase keepalive failed: ${res.status}`);
  }
  console.log("Supabase keepalive OK");
};

export const config = { schedule: "0 0 */5 * *" };
