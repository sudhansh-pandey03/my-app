import { Chai0Logo } from "@/components/brand/chai0-logo";

export default function AuthLayout({
    children,
  }: Readonly<{
    children: React.ReactNode;
  }>) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-8 bg-background px-4 py-16">
        <Chai0Logo />
        {children}
      </div>
    );
  }