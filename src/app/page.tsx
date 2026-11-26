import CalculatorWorkspace from "@/components/CalculatorWorkspace";

export default function Home() {
  return (
    <main className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#060709] text-zinc-100 flex flex-col selection:bg-amber-500 selection:text-black">
      <CalculatorWorkspace />
    </main>
  );
}
