"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { KidMascot } from "@/components/kid-mascot";
import { STARTER_CODE } from "@/lib/games/starter";

/** What the kid made, and how they'll hand it in. */
type Kind = "pygame-code" | "pygame-zip" | "html5" | "embed";

const KINDS: {
  id: Kind;
  emoji: string;
  title: string;
  hint: string;
  color: string;
}[] = [
  {
    id: "pygame-code",
    emoji: "🐍",
    title: "Escrevi em Python",
    hint: "Vou colar meu código",
    color: "bg-kid-mint",
  },
  {
    id: "pygame-zip",
    emoji: "📦",
    title: "Meu Python tem vários arquivos",
    hint: "Vou mandar a pasta zipada",
    color: "bg-kid-sky",
  },
  {
    id: "html5",
    emoji: "🎮",
    title: "Fiz no microStudio",
    hint: "Vou mandar o .zip que exportei",
    color: "bg-kid-sun",
  },
  {
    id: "embed",
    emoji: "🕹️",
    title: "Fiz no MakeCode",
    hint: "Tenho o link do meu jogo",
    color: "bg-kid-berry",
  },
];

const HEADINGS = [
  { title: "Como você fez seu jogo?", sub: "Escolhe uma opção pra começar 👇" },
  {
    title: "Manda o seu jogo!",
    sub: "Arrasta o arquivo ou clica pra escolher.",
  },
  { title: "Última parte!", sub: "Uma capa bonita e o nome do jogo." },
];

export function AddGameDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  const [step, setStep] = useState(1);
  const [kind, setKind] = useState<Kind | null>(null);

  const [code, setCode] = useState("");
  const [gameZip, setGameZip] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [multiplayer, setMultiplayer] = useState(false);

  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");

  function reset() {
    setStep(1);
    setKind(null);
    setCode("");
    setGameZip(null);
    setUrl("");
    setMultiplayer(false);
    setImage(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setTitle("");
    setAuthor("");
  }

  function pickImage(file: File | null) {
    if (preview) URL.revokeObjectURL(preview);
    setImage(file);
    setPreview(file ? URL.createObjectURL(file) : null);
  }

  const step2Ready =
    (kind === "pygame-code" && code.trim().length > 0) ||
    ((kind === "pygame-zip" || kind === "html5") && !!gameZip) ||
    (kind === "embed" && url.trim().length > 0);
  const step3Ready = !!image && title.trim() !== "" && author.trim() !== "";

  async function publish() {
    if (!kind || !step3Ready) return;
    setPending(true);

    const data = new FormData();
    data.set("title", title.trim());
    data.set("author", author.trim());
    data.set("image", image!);
    data.set(
      "type",
      kind === "embed" ? "embed" : kind === "html5" ? "html5" : "pygame",
    );
    if (kind === "pygame-code") data.set("code", code);
    if (kind === "pygame-zip") data.set("projectZip", gameZip!);
    if (kind === "html5") data.set("zip", gameZip!);
    if (kind === "embed") {
      data.set("url", url.trim());
      if (multiplayer) data.set("multiplayer", "on");
    }

    try {
      const res = await fetch("/api/games", { method: "POST", body: data });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error ?? "Não deu para salvar o jogo");

      toast.success("Seu jogo está no ar! 🎉");
      if (Array.isArray(json?.warnings)) {
        for (const w of json.warnings)
          toast.warning(String(w), { duration: 9000 });
      }
      setOpen(false);
      reset();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Algo deu errado 😕");
    } finally {
      setPending(false);
    }
  }

  const heading = HEADINGS[step - 1];

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) reset();
      }}
    >
      <DialogTrigger render={<Button className="w-full sm:w-auto" />}>
        <Plus className="size-4" />
        Novo jogo
      </DialogTrigger>

      {/* Mascot/heading pinned on top, buttons pinned at the bottom, only the
          step content scrolls. Otherwise the action button drifts off-screen on
          a laptop, which is exactly where a kid gives up. */}
      <DialogContent className="kid-panel bg-kid-cream text-kid-ink flex max-h-[90vh] flex-col gap-0 rounded-4xl p-0 sm:max-w-xl">
        <DialogHeader className="shrink-0 flex-row items-center gap-3 px-6 pt-6">
          <KidMascot
            mood={step === 1 ? "happy" : step === 2 ? "focused" : "cheer"}
          />
          <div className="min-w-0">
            <DialogTitle className="text-kid-ink text-2xl font-extrabold tracking-tight sm:text-3xl">
              {heading.title}
            </DialogTitle>
            <DialogDescription className="text-base">
              {heading.sub}
            </DialogDescription>
          </div>
        </DialogHeader>

        <div className="shrink-0 px-6 pt-4">
          <Steps current={step} />
        </div>

        <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto px-6 py-4">
          {step === 1 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {KINDS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => {
                    setKind(k.id);
                    setGameZip(null);
                    setStep(2);
                  }}
                  className={cn(
                    "kid-tile text-kid-ink flex flex-col items-start gap-0.5 rounded-3xl p-4 text-left",
                    "focus-visible:outline-kid-ink focus-visible:outline-3 focus-visible:outline-offset-2",
                    k.color,
                  )}
                >
                  <span className="text-4xl">{k.emoji}</span>
                  <span className="mt-1 text-lg leading-tight font-extrabold">
                    {k.title}
                  </span>
                  <span className="text-sm font-semibold opacity-70">
                    {k.hint}
                  </span>
                </button>
              ))}
            </div>
          )}

          {step === 2 && kind === "pygame-code" && (
            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="code" className="text-base">
                  Cola aqui o seu código
                </Label>
                <button
                  type="button"
                  onClick={() => setCode(STARTER_CODE)}
                  className="text-kid-grape text-sm font-bold underline underline-offset-4"
                >
                  ✨ usar um exemplo
                </button>
              </div>
              <Textarea
                id="code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                spellCheck={false}
                placeholder="import pygame&#10;..."
                className="h-56 resize-y rounded-2xl p-4 font-mono text-xs leading-relaxed"
              />
              <p className="text-sm font-medium opacity-70">
                Pode colar do jeitinho que você escreveu, a gente arruma pra
                rodar no navegador. 🪄
              </p>
            </div>
          )}

          {step === 2 && (kind === "pygame-zip" || kind === "html5") && (
            <DropZone
              accept=".zip,application/zip,application/x-zip-compressed"
              file={gameZip}
              onPick={setGameZip}
              emoji="📦"
              label="Solta o .zip aqui"
              hint={
                kind === "html5"
                  ? "No microStudio: Export → HTML5"
                  : "A pasta do seu jogo, com o main.py dentro"
              }
            />
          )}

          {step === 2 && kind === "embed" && (
            <div className="grid gap-2">
              <Label htmlFor="url" className="text-base">
                Cola o link do seu jogo
              </Label>
              <Input
                id="url"
                type="url"
                inputMode="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://arcade.makecode.com/..."
                className="h-14 rounded-2xl px-4 text-base"
              />
              <p className="text-sm font-medium opacity-70">
                No MakeCode, clica em <strong>Share</strong> e copia o link. 🔗
              </p>

              {/* There is no way to detect multiplayer blocks from the link, so
                the kid tells us. It turns on "Jogar com amigos" on the card. */}
              <label className="border-kid-ink bg-kid-paper mt-2 flex cursor-pointer items-start gap-3 rounded-2xl border-3 p-4">
                <input
                  type="checkbox"
                  checked={multiplayer}
                  onChange={(e) => setMultiplayer(e.target.checked)}
                  className="accent-kid-grape mt-0.5 size-5 shrink-0"
                />
                <span>
                  <span className="block text-base font-extrabold">
                    🎮 Meu jogo tem multiplayer
                  </span>
                  <span className="block text-sm font-semibold opacity-70">
                    Marca aqui se usou os blocos de multiplayer. Assim os amigos
                    podem entrar com um código (até 4 jogadores).
                  </span>
                </span>
              </label>
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-4">
              <DropZone
                accept="image/png,image/jpeg,image/webp,image/gif"
                file={image}
                onPick={pickImage}
                preview={preview}
                emoji="🖼️"
                label="Escolhe uma capa"
                hint="Uma imagem que mostre o seu jogo"
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="title" className="text-base">
                    Nome do jogo
                  </Label>
                  <Input
                    id="title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={120}
                    placeholder="Nave Espacial"
                    className="h-14 rounded-2xl px-4 text-base"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="author" className="text-base">
                    Quem fez?
                  </Label>
                  <Input
                    id="author"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    maxLength={120}
                    placeholder="Seu nome"
                    className="h-14 rounded-2xl px-4 text-base"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="border-kid-ink/15 flex shrink-0 items-center justify-between gap-3 border-t px-6 py-4">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              disabled={pending}
              className="text-kid-ink flex items-center gap-1 text-base font-bold opacity-70 hover:opacity-100 disabled:opacity-40"
            >
              <ArrowLeft className="size-5" />
              Voltar
            </button>
          ) : (
            <span />
          )}

          {step === 2 && (
            <Button
              type="button"
              disabled={!step2Ready}
              onClick={() => setStep(3)}
              className="kid-chunky bg-kid-grape h-14 rounded-2xl px-7 text-lg text-white"
            >
              Continuar →
            </Button>
          )}

          {step === 3 && (
            <Button
              type="button"
              disabled={!step3Ready || pending}
              onClick={publish}
              className="kid-chunky bg-kid-grape h-14 rounded-2xl px-7 text-lg text-white"
            >
              {pending ? (
                <Loader2 className="size-5 animate-spin" />
              ) : (
                <span className="text-xl">🚀</span>
              )}
              Publicar!
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Steps({ current }: { current: number }) {
  const colors = ["bg-kid-mint", "bg-kid-sun", "bg-kid-grape"];
  return (
    <div className="flex items-center gap-2" aria-hidden="true">
      {colors.map((c, i) => (
        <span
          key={c}
          className={cn(
            "border-kid-ink h-3 flex-1 rounded-full border-2 transition-colors",
            i < current ? c : "bg-kid-paper",
          )}
        />
      ))}
    </div>
  );
}

function DropZone({
  accept,
  file,
  onPick,
  preview,
  emoji,
  label,
  hint,
}: {
  accept: string;
  file: File | null;
  onPick: (f: File | null) => void;
  preview?: string | null;
  emoji: string;
  label: string;
  hint: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  return (
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const dropped = e.dataTransfer.files?.[0];
        if (dropped) onPick(dropped);
      }}
      className={cn(
        "border-kid-ink relative flex w-full flex-col items-center justify-center gap-1 overflow-hidden rounded-3xl border-3 border-dashed p-8 text-center transition-colors",
        "focus-visible:outline-kid-ink focus-visible:outline-3 focus-visible:outline-offset-2",
        over ? "bg-kid-mint" : file ? "bg-kid-sun" : "bg-kid-paper",
      )}
    >
      {preview && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={preview}
          alt=""
          className="absolute inset-0 size-full object-cover opacity-40"
        />
      )}
      <span className="relative z-10 text-5xl">{emoji}</span>
      <span className="text-kid-ink relative z-10 text-lg font-extrabold">
        {file ? file.name : label}
      </span>
      <span className="text-kid-ink relative z-10 text-sm font-semibold opacity-70">
        {file ? "Clica pra trocar" : hint}
      </span>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => onPick(e.target.files?.[0] ?? null)}
      />
    </button>
  );
}
