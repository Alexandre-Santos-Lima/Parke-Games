"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Code2,
  FileArchive,
  Globe,
  ImageIcon,
  Loader2,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { STARTER_CODE } from "@/lib/games/starter";

type GameType = "pygame" | "html5" | "embed";

export function AddGameDialog() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [tab, setTab] = useState<GameType>("pygame");
  const [pygameMode, setPygameMode] = useState<"code" | "zip">("code");
  const [imageName, setImageName] = useState<string | null>(null);
  const [zipName, setZipName] = useState<string | null>(null);
  const [projectZipName, setProjectZipName] = useState<string | null>(null);

  function reset() {
    formRef.current?.reset();
    setImageName(null);
    setZipName(null);
    setProjectZipName(null);
    setPygameMode("code");
    setTab("pygame");
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    const data = new FormData(e.currentTarget);
    data.set("type", tab);
    try {
      const res = await fetch("/api/games", { method: "POST", body: data });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error ?? "Falha ao salvar o jogo");
      toast.success("Jogo adicionado!");
      if (Array.isArray(json?.warnings)) {
        for (const w of json.warnings)
          toast.warning(String(w), { duration: 9000 });
      }
      setOpen(false);
      reset();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro inesperado");
    } finally {
      setPending(false);
    }
  }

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
        Adicionar Game
      </DialogTrigger>
      <DialogContent className="glass-strong max-h-[90vh] gap-0 overflow-y-auto border-0 sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Adicionar Game</DialogTitle>
          <DialogDescription>
            Publique um jogo em Pygame (código), um export HTML5 em .zip
            (microStudio, Godot…) ou embarque por URL (MakeCode Arcade, jogos
            públicos).
          </DialogDescription>
        </DialogHeader>

        <form ref={formRef} onSubmit={onSubmit} className="grid gap-4 py-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="title">Nome do jogo</Label>
              <Input id="title" name="title" required maxLength={120} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="author">Autor</Label>
              <Input id="author" name="author" required maxLength={120} />
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="image">Imagem do jogo</Label>
            <Input
              id="image"
              name="image"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              required
              className="file:text-foreground file:mr-3 file:cursor-pointer"
              onChange={(e) => setImageName(e.target.files?.[0]?.name ?? null)}
            />
            <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <ImageIcon className="size-3.5" />
              {imageName ?? "PNG, JPG, WEBP ou GIF — até 5MB"}
            </p>
          </div>

          <Tabs value={tab} onValueChange={(v) => setTab(v as GameType)}>
            <TabsList className="w-full">
              <TabsTrigger value="pygame" className="flex-1">
                <Code2 className="size-4" />
                Pygame
              </TabsTrigger>
              <TabsTrigger value="html5" className="flex-1">
                <FileArchive className="size-4" />
                HTML5<span className="hidden sm:inline">&nbsp;(zip)</span>
              </TabsTrigger>
              <TabsTrigger value="embed" className="flex-1">
                <Globe className="size-4" />
                <span className="sm:hidden">URL</span>
                <span className="hidden sm:inline">MakeCode / URL</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="pygame" className="mt-4 grid gap-3">
              <div className="bg-muted/50 grid grid-cols-2 gap-1 rounded-lg p-1">
                <Button
                  type="button"
                  size="sm"
                  variant={pygameMode === "code" ? "default" : "ghost"}
                  onClick={() => setPygameMode("code")}
                >
                  <Code2 className="size-4" />
                  Colar código
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={pygameMode === "zip" ? "default" : "ghost"}
                  onClick={() => setPygameMode("zip")}
                >
                  <FileArchive className="size-4" />
                  Projeto (.zip)
                </Button>
              </div>

              {pygameMode === "code" ? (
                <div className="grid gap-2">
                  <Label htmlFor="code">Código do jogo (main.py)</Label>
                  <Textarea
                    id="code"
                    name="code"
                    required={tab === "pygame" && pygameMode === "code"}
                    defaultValue={STARTER_CODE}
                    spellCheck={false}
                    className="h-52 resize-y font-mono text-xs leading-relaxed"
                  />
                  <p className="text-muted-foreground text-xs">
                    Cole seu Pygame normal — a plataforma adapta automaticamente
                    para rodar no navegador.
                  </p>
                </div>
              ) : (
                <div className="grid gap-2">
                  <Label htmlFor="projectZip">Projeto Pygame (.zip)</Label>
                  <Input
                    id="projectZip"
                    name="projectZip"
                    type="file"
                    accept=".zip,application/zip,application/x-zip-compressed"
                    required={tab === "pygame" && pygameMode === "zip"}
                    className="file:text-foreground file:mr-3 file:cursor-pointer"
                    onChange={(e) =>
                      setProjectZipName(e.target.files?.[0]?.name ?? null)
                    }
                  />
                  <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
                    <FileArchive className="size-3.5" />
                    {projectZipName ??
                      "Zip com main.py na raiz + assets/módulos. O loop vira async automaticamente."}
                  </p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="html5" className="mt-4 grid gap-2">
              <Label htmlFor="zip">Export HTML5 (.zip)</Label>
              <Input
                id="zip"
                name="zip"
                type="file"
                accept=".zip,application/zip,application/x-zip-compressed"
                required={tab === "html5"}
                className="file:text-foreground file:mr-3 file:cursor-pointer"
                onChange={(e) => setZipName(e.target.files?.[0]?.name ?? null)}
              />
              <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
                <FileArchive className="size-3.5" />
                {zipName ??
                  "No microStudio: Export → HTML5. O zip precisa ter um index.html."}
              </p>
            </TabsContent>

            <TabsContent value="embed" className="mt-4 grid gap-2">
              <Label htmlFor="url">URL do jogo</Label>
              <Input
                id="url"
                name="url"
                type="url"
                required={tab === "embed"}
                placeholder="https://arcade.makecode.com/S12345-..."
                inputMode="url"
              />
              <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
                <Globe className="size-3.5" />
                MakeCode Arcade: clique em Share e cole o link. Também serve
                para jogos públicos do microStudio, itch.io, etc.
              </p>
            </TabsContent>
          </Tabs>

          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Plus className="size-4" />
              )}
              Salvar jogo
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
