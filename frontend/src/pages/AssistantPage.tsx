import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, CheckCircle2, Plus, Send } from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { intelligenceService } from "@/services/phase6";
import { cn } from "@/utils";

const QUICK_PROMPTS = [
  "What did I study yesterday?",
  "Show my last 30 days of coding activity",
  "Give me my weekly review",
  "What should I focus on tomorrow?",
  "Which topics are pending?",
];

export function AssistantPage() {
  const queryClient = useQueryClient();
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [input, setInput] = useState("");

  const { data: conversations = [] } = useQuery({
    queryKey: ["ai-conversations"],
    queryFn: () => intelligenceService.listConversations(),
  });

  useEffect(() => {
    if (!activeConvId && conversations.length > 0) {
      setActiveConvId(conversations[0].id);
    }
  }, [conversations, activeConvId]);

  const { data: messages = [] } = useQuery({
    queryKey: ["ai-messages", activeConvId],
    queryFn: () => intelligenceService.listMessages(activeConvId!),
    enabled: Boolean(activeConvId),
  });

  const createConvMutation = useMutation({
    mutationFn: (title: string) => intelligenceService.createConversation(title),
    onSuccess: (conv) => {
      setActiveConvId(conv.id);
      queryClient.invalidateQueries({ queryKey: ["ai-conversations"] });
    },
  });

  const sendMutation = useMutation({
    mutationFn: async (text: string) => {
      let convId = activeConvId;
      if (!convId) {
        const created = await intelligenceService.createConversation(text.slice(0, 40));
        convId = created.id;
        setActiveConvId(convId);
        queryClient.invalidateQueries({ queryKey: ["ai-conversations"] });
      }
      return intelligenceService.sendMessage(convId, text);
    },
    onSuccess: () => {
      setInput("");
      queryClient.invalidateQueries({ queryKey: ["ai-messages"] });
    },
  });

  const approveMutation = useMutation({
    mutationFn: (args: { messageId: string; index: number }) =>
      intelligenceService.approveAction(args.messageId, args.index),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-messages"] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const handleSend = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sendMutation.isPending) return;
    sendMutation.mutate(input.trim());
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-accent" />
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              AI Learning Assistant
            </h1>
          </div>
          <p className="mt-1 text-xs text-secondary">
            Grounded strictly in your real database records. All task suggestions require your explicit approval.
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => createConvMutation.mutate(`Session ${conversations.length + 1}`)}
        >
          <Plus className="h-3.5 w-3.5" />
          New Chat
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Conversations sidebar */}
        <Card className="divide-y divide-border overflow-hidden lg:col-span-3">
          {conversations.length === 0 ? (
            <p className="p-4 text-xs text-muted">Start asking a question to create a chat.</p>
          ) : (
            conversations.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveConvId(c.id)}
                className={cn(
                  "flex w-full items-center justify-between px-4 py-3 text-left text-xs transition-colors hover:bg-elevated/40",
                  activeConvId === c.id && "bg-accent-soft/40 font-semibold text-accent"
                )}
              >
                <span className="truncate">{c.title}</span>
              </button>
            ))
          )}
        </Card>

        {/* Chat window */}
        <Card className="flex h-[560px] flex-col overflow-hidden lg:col-span-9">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                  <Bot className="h-6 w-6" />
                </div>
                <h2 className="mt-3 text-sm font-semibold text-foreground">
                  Ask anything about your real learning data
                </h2>
                <p className="mt-1 max-w-md text-xs text-muted">
                  I never invent missing study hours or fake streaks. Add an optional `LLM_API_KEY` in `backend/.env` for generative replies.
                </p>
                <div className="mt-5 flex max-w-lg flex-wrap justify-center gap-2">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMutation.mutate(q)}
                      className="rounded-full border border-border bg-canvas px-3 py-1.5 text-xs text-secondary transition-colors hover:border-accent hover:text-foreground"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={cn(
                    "flex",
                    m.role === "user" ? "justify-end" : "justify-start"
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[85%] space-y-2.5 rounded-2xl px-4 py-3 text-xs leading-relaxed",
                      m.role === "user"
                        ? "bg-accent text-accent-foreground"
                        : "border border-border bg-canvas text-foreground"
                    )}
                  >
                    <div className="whitespace-pre-wrap">{m.content}</div>

                    {m.proposed_actions && m.proposed_actions.length > 0 && (
                      <div className="space-y-2 border-t border-border pt-2.5">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                          Proposed Action (Requires Approval)
                        </div>
                        {m.proposed_actions.map((act, idx) => (
                          <div
                            key={idx}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface p-2.5"
                          >
                            <div>
                              <div className="font-medium text-foreground">{act.title}</div>
                              <div className="text-[10px] text-muted">
                                Priority: {act.priority} · {act.estimated_minutes}m
                              </div>
                            </div>
                            {act.approved ? (
                              <Badge variant="success">
                                <CheckCircle2 className="mr-1 h-3 w-3" />
                                Added to Tasks
                              </Badge>
                            ) : (
                              <Button
                                size="sm"
                                onClick={() =>
                                  approveMutation.mutate({ messageId: m.id, index: idx })
                                }
                              >
                                Approve
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSend}
            className="flex items-center gap-2 border-t border-border bg-surface p-3"
          >
            <Input
              placeholder="Ask e.g. 'What did I study yesterday?' or 'Weekly review'..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <Button type="submit" disabled={sendMutation.isPending}>
              <Send className="h-4 w-4" />
              Send
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
