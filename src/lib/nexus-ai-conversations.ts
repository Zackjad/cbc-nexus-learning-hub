import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";

export type SavedNexusMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
};

export type SavedNexusConversation = {
  id: string;
  title: string;
  grade: number | null;
  subject: string | null;
  updated_at: string;
  messages: SavedNexusMessage[];
};

function assertConversationStorageAvailable(userId: string): void {
  if (!userId || !isSupabaseConfigured()) {
    throw new Error("Connect and sign in to CBC NEXUS to save AI conversations.");
  }
}

export async function listNexusConversations(userId: string): Promise<SavedNexusConversation[]> {
  assertConversationStorageAvailable(userId);

  const { data: conversations, error: conversationError } = await supabase
    .from("ai_conversations")
    .select("id,title,grade,subject,updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(40);
  if (conversationError) throw conversationError;
  if (!conversations?.length) return [];

  const { data: messages, error: messageError } = await supabase
    .from("ai_messages")
    .select("id,conversation_id,role,content,created_at")
    .in(
      "conversation_id",
      conversations.map((conversation) => conversation.id),
    )
    .order("created_at", { ascending: true });
  if (messageError) throw messageError;

  const messagesByConversation = new Map<string, SavedNexusMessage[]>();
  for (const message of messages ?? []) {
    if (message.role !== "user" && message.role !== "assistant") continue;
    const savedMessage: SavedNexusMessage = {
      id: message.id,
      role: message.role,
      content: message.content,
      created_at: message.created_at,
    };
    const existing = messagesByConversation.get(message.conversation_id) ?? [];
    existing.push(savedMessage);
    messagesByConversation.set(message.conversation_id, existing);
  }

  return conversations.map((conversation) => ({
    ...conversation,
    messages: messagesByConversation.get(conversation.id) ?? [],
  }));
}

export async function saveNexusConversationMessage({
  userId,
  conversationId,
  title,
  grade,
  subject,
  message,
}: {
  userId: string;
  conversationId: string;
  title: string;
  grade: number;
  subject: string;
  message: SavedNexusMessage;
}): Promise<void> {
  assertConversationStorageAvailable(userId);

  const { error: conversationError } = await supabase.from("ai_conversations").upsert(
    {
      id: conversationId,
      user_id: userId,
      title,
      grade,
      subject,
      updated_at: message.created_at,
    },
    { onConflict: "id" },
  );
  if (conversationError) throw conversationError;

  const { error: messageError } = await supabase.from("ai_messages").insert({
    id: message.id,
    conversation_id: conversationId,
    role: message.role,
    content: message.content,
    created_at: message.created_at,
  });
  if (messageError) throw messageError;
}

export async function deleteNexusConversation(userId: string, conversationId: string): Promise<void> {
  assertConversationStorageAvailable(userId);
  const { error } = await supabase
    .from("ai_conversations")
    .delete()
    .eq("id", conversationId)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function deleteNexusMessages(
  userId: string,
  conversationId: string,
  messageIds: string[],
): Promise<void> {
  assertConversationStorageAvailable(userId);
  if (messageIds.length === 0) return;
  const { error } = await supabase
    .from("ai_messages")
    .delete()
    .eq("conversation_id", conversationId)
    .in("id", messageIds);
  if (error) throw error;
}
