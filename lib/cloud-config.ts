// This publishable key is intentionally public; database RLS enforces ownership.
// Never use a secret or service-role key here.
const defaultUrl="https://ddzamzqzpvwwlcdnmyyf.supabase.co";
const defaultKey="sb_publishable_kFHJaYvMZygVE6E7cpg0qg_Qb5Jnfeb";
export function cloudConfig(){
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if(url||key)return url&&key&&key.startsWith("sb_publishable_")?{url,key}:null;
  return {url:defaultUrl,key:defaultKey};
}
