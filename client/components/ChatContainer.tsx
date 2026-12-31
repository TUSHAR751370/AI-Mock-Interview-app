"use client";

import { useEffect, useRef } from "react";

export type DifficultyLevel = "Easy" | "Medium" | "Hard";
export type AdaptationDecision = "increase" | "decrease" | "maintain";

export interface Message {
  id: string;
  content: string;
  isUser: boolean;
  timestamp: Date;
  type?: "question" | "feedback" | "answer";
  difficulty?: DifficultyLevel;
  decision?: AdaptationDecision;
  decisionReason?: string;
  isSkipped?: boolean;
  isRepeated?: boolean;
}

interface ChatContainerProps {
  messages: Message[];
  isLoading: boolean;
}

const difficultyStyle: Record<DifficultyLevel, string> = {
  Easy: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25",
  Medium: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25",
  Hard: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25",
};

const decisionBadge: Record<
  AdaptationDecision,
  { label: string; style: string }
> = {
  increase: {
    label: "↑ Difficulty Increased",
    style: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25",
  },
  maintain: {
    label: "→ Difficulty Maintained",
    style: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/25",
  },
  decrease: {
    label: "↓ Stepping Down",
    style: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/25",
  },
};

const ChatContainer = ({ messages, isLoading }: ChatContainerProps) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
      {messages.length === 0 && !isLoading && (
        <div className="flex items-center justify-center h-full text-muted-foreground">
          <p>Start an interview to begin</p>
        </div>
      )}
      {messages.map((message) => (
        <div
          key={message.id}
          className={`flex ${message.isUser ? "justify-end" : "justify-start"}`}
        >
          <div
            className={`max-w-[85%] sm:max-w-xl px-4 py-3 rounded-2xl border ${
              message.isUser
                ? message.isSkipped
                  ? "bg-muted/60 text-muted-foreground border-border italic rounded-br-sm"
                  : "bg-primary text-primary-foreground border-primary/20 rounded-br-sm"
                : message.type === "feedback"
                  ? "bg-muted/50 text-foreground border-border/60 rounded-bl-sm"
                  : "bg-card text-card-foreground border-border shadow-sm rounded-bl-sm"
            }`}
          >
            {!message.isUser && (message.difficulty || message.decision || message.isRepeated) && (
              <div className="flex flex-wrap items-center gap-1.5 mb-2">
                {message.type === "question" && message.difficulty && (
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${difficultyStyle[message.difficulty]}`}
                  >
                    {message.difficulty}
                  </span>
                )}
                {message.type === "feedback" && message.decision && (
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${decisionBadge[message.decision].style}`}
                  >
                    {decisionBadge[message.decision].label}
                  </span>
                )}
                {message.isRepeated && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25">
                    Repeated Answer Detected
                  </span>
                )}
                {message.isSkipped && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border bg-muted text-muted-foreground border-border">
                    Skipped
                  </span>
                )}
              </div>
            )}

            <p className="text-sm leading-relaxed whitespace-pre-wrap">
              {message.content}
            </p>

            {!message.isUser && message.type === "feedback" && message.decisionReason && (
              <p className="text-[11px] text-muted-foreground mt-2 pt-2 border-t border-border/40">
                {message.decisionReason}
              </p>
            )}
          </div>
        </div>
      ))}
      {isLoading && (
        <div className="flex justify-start">
          <div className="bg-muted/60 text-muted-foreground border border-border/50 px-4 py-2.5 rounded-2xl rounded-bl-sm">
            <p className="text-sm animate-pulse">AI is analyzing and adapting...</p>
          </div>
        </div>
      )}
      <div ref={bottomRef} />
    </div>
  );
};

export default ChatContainer;
