"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { Check, ChevronDown, GraduationCap, Sparkles, Trash2, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { generateLesson, deleteLesson } from "./actions";

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface LessonRow {
  id: string;
  topic: string;
  content: string;
  quiz: unknown;
  createdAt: Date;
}

// Fixed locale + options so server-rendered HTML matches client hydration regardless of the
// server process's or browser's default locale (avoids a hydration mismatch).
function formatDateTime(date: Date | string) {
  return new Date(date).toLocaleString("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function asQuiz(value: unknown): QuizQuestion[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (q): q is QuizQuestion => !!q && typeof q === "object" && Array.isArray((q as QuizQuestion).options),
  );
}

function Quiz({ questions }: { questions: QuizQuestion[] }) {
  const [answers, setAnswers] = React.useState<Record<number, number>>({});

  return (
    <div className="flex flex-col gap-4">
      {questions.map((q, qi) => {
        const answered = answers[qi];
        return (
          <div key={qi} className="rounded-lg border border-border p-3">
            <p className="text-sm font-medium">
              {qi + 1}. {q.question}
            </p>
            <div className="mt-2 flex flex-col gap-1.5">
              {q.options.map((option, oi) => {
                const isCorrect = oi === q.correctIndex;
                const isPicked = answered === oi;
                const showState = answered !== undefined;
                return (
                  <button
                    key={oi}
                    disabled={showState}
                    onClick={() => setAnswers((prev) => ({ ...prev, [qi]: oi }))}
                    className={cn(
                      "flex items-center justify-between rounded-md border px-3 py-2 text-left text-sm transition-colors",
                      !showState && "border-border hover:border-primary/40 hover:bg-accent/50",
                      showState && isCorrect && "border-success bg-success/10",
                      showState && isPicked && !isCorrect && "border-destructive bg-destructive/10",
                      showState && !isPicked && !isCorrect && "border-border opacity-60",
                    )}
                  >
                    <span>{option}</span>
                    {showState && isCorrect && <Check className="size-4 shrink-0 text-success" />}
                    {showState && isPicked && !isCorrect && <X className="size-4 shrink-0 text-destructive" />}
                  </button>
                );
              })}
            </div>
            {answered !== undefined && (
              <p className="mt-2 text-xs text-muted-foreground">{q.explanation}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function LessonDetail({ lesson }: { lesson: LessonRow }) {
  const quiz = asQuiz(lesson.quiz);
  return (
    <div className="flex flex-col gap-4 border-t border-border px-4 py-4">
      <div className="whitespace-pre-wrap text-sm leading-relaxed">{lesson.content}</div>
      {quiz.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Quiz
          </p>
          <Quiz questions={quiz} />
        </div>
      )}
    </div>
  );
}

export function LearningClient({ initialLessons }: { initialLessons: LessonRow[] }) {
  const [error, formAction, isPending] = useActionState(generateLesson, undefined);
  const [isDeleting, startTransition] = useTransition();
  const [openId, setOpenId] = React.useState<string | null>(null);
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (error === "OK") {
      toast.success("Lesson generated.");
      formRef.current?.reset();
    } else if (error) {
      toast.error(error);
    }
  }, [error]);

  function handleDelete(id: string) {
    startTransition(() => deleteLesson(id));
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Learning Hub</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pick a QA/testing topic — AI generates a short lesson and a 5-question quiz on
            the spot.
          </p>
        </div>
        <Badge variant="secondary">v1 (lite)</Badge>
      </div>

      <Card>
        <CardContent className="p-5">
          <form ref={formRef} action={formAction} className="flex items-end gap-3">
            <div className="flex flex-1 flex-col gap-1.5">
              <label htmlFor="topic" className="text-sm font-medium">
                Topic
              </label>
              <Input
                id="topic"
                name="topic"
                placeholder="e.g. Playwright locators, SQL joins, API contract testing…"
                required
              />
            </div>
            <Button type="submit" variant="brand" className="gap-2" disabled={isPending}>
              <Sparkles className="size-4" />
              {isPending ? "Generating…" : "Generate Lesson"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">Lessons ({initialLessons.length})</h2>
        {initialLessons.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <GraduationCap className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                No lessons yet — pick a topic above to generate your first one.
              </p>
            </CardContent>
          </Card>
        ) : (
          initialLessons.map((lesson) => (
            <Card key={lesson.id} className="overflow-hidden py-0">
              <Collapsible open={openId === lesson.id} onOpenChange={(o) => setOpenId(o ? lesson.id : null)}>
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <CollapsibleTrigger className="flex flex-1 items-center gap-2 text-left">
                    <ChevronDown
                      className={cn(
                        "size-4 shrink-0 text-muted-foreground transition-transform",
                        openId === lesson.id && "rotate-180",
                      )}
                    />
                    <div>
                      <p className="text-sm font-medium">{lesson.topic}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(lesson.createdAt)}
                      </p>
                    </div>
                  </CollapsibleTrigger>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={isDeleting}
                    onClick={() => handleDelete(lesson.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <CollapsibleContent>
                  <LessonDetail lesson={lesson} />
                </CollapsibleContent>
              </Collapsible>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
