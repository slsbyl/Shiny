import type { ReactNode } from "react";
import SectionTitle from "@/components/brand/SectionTitle";

/** The paper-backed title strip used at the top of inner pages. */
const PageHeading = ({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) => (
  <section className="leopard-paper border-b border-ink/10">
    <div className="mx-auto max-w-[1010px] px-5 py-12 md:py-16">
      <SectionTitle as="h1" title={title} subtitle={subtitle} />
      {children}
    </div>
  </section>
);

export default PageHeading;
