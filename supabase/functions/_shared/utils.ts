
import { SupabaseClient } from "npm:@supabase/supabase-js@2.39.3";

// Helper function to get User ID from Supabase Auth JWT
export async function getUserIdFromToken(
  supabaseClient: SupabaseClient,
  req: Request
): Promise<string | null> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    console.warn("Missing or invalid Authorization header");
    return null;
  }
  console.log('authHeader', authHeader)
  const token = authHeader.split(" ")[1];
  console.log('token', token)

  const {
    data: { user },
    error,
  } = await supabaseClient.auth.getUser(token);
  if (error) {
    console.error("Error getting user from token:", error.message);
    return null;
  }
  return user?.id ?? null;
}