// Edge Function (Deno): recebe o clique em Aprovar/Rejeitar no Telegram,
// atualiza o post e, se aprovado, dispara o workflow "publish" no GitHub.
// Deploy: supabase functions deploy telegram-webhook --no-verify-jwt (feito pelo workflow setup-supabase)
import { createClient } from "jsr:@supabase/supabase-js@2";

const env = (k: string) => {
  const v = Deno.env.get(k);
  if (!v) throw new Error(`variável ${k} não configurada`);
  return v;
};

const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

async function tg(method: string, body: Record<string, unknown>) {
  const res = await fetch(`https://api.telegram.org/bot${env("TELEGRAM_BOT_TOKEN")}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) console.error(`Telegram ${method}: HTTP ${res.status} ${await res.text()}`);
}

async function dispatchPublish(postId: string) {
  const res = await fetch(`https://api.github.com/repos/${env("GH_REPO")}/dispatches`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env("GH_DISPATCH_TOKEN")}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ event_type: "publish", client_payload: { post_id: postId } }),
  });
  if (!res.ok) throw new Error(`GitHub dispatch: HTTP ${res.status} ${await res.text()}`);
}

interface CallbackQuery {
  id: string;
  data?: string;
  from: { id: number };
  message?: { message_id: number; chat: { id: number }; text?: string };
}

Deno.serve(async (req) => {
  // Só aceita chamadas do Telegram com o segredo combinado no setWebhook
  if (req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env("TELEGRAM_WEBHOOK_SECRET")) {
    return new Response("forbidden", { status: 403 });
  }

  const update = (await req.json()) as { callback_query?: CallbackQuery };
  const cb = update.callback_query;
  if (!cb?.data || !cb.message) return new Response("ok");

  // Só o dono do bot pode aprovar
  if (String(cb.message.chat.id) !== env("TELEGRAM_CHAT_ID")) {
    await tg("answerCallbackQuery", { callback_query_id: cb.id, text: "Sem permissão." });
    return new Response("ok");
  }

  const [action, postId] = cb.data.split(":");
  if (!postId || (action !== "approve" && action !== "reject")) return new Response("ok");

  // Só muda posts que ainda estão esperando (evita clique duplo publicar duas vezes)
  const status = action === "approve" ? "approved" : "rejected";
  const { data, error } = await db
    .from("posts")
    .update({ status })
    .eq("id", postId)
    .eq("status", "pending_approval")
    .select("headline")
    .maybeSingle();

  if (error) {
    console.error(error);
    await tg("answerCallbackQuery", { callback_query_id: cb.id, text: "Erro ao atualizar o post." });
    return new Response("ok");
  }
  if (!data) {
    await tg("answerCallbackQuery", { callback_query_id: cb.id, text: "Esse post já foi decidido." });
    return new Response("ok");
  }

  let note = status === "approved" ? "Aprovado. Publicando..." : "Rejeitado.";
  if (status === "approved") {
    try {
      await dispatchPublish(postId);
    } catch (err) {
      console.error(err);
      note = "Aprovado, mas falhou ao disparar a publicação. Veja os logs.";
    }
  }

  await tg("answerCallbackQuery", { callback_query_id: cb.id, text: note });
  // Tira os botões e marca a decisão na mensagem
  await tg("editMessageReplyMarkup", {
    chat_id: cb.message.chat.id,
    message_id: cb.message.message_id,
    reply_markup: { inline_keyboard: [[{ text: note, callback_data: "noop" }]] },
  });
  return new Response("ok");
});
