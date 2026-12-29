import type { ReactNode } from "react";
import { Card } from "../Card";
import Title from "../Title";

/** One question of the checkout, in its own card. `id`: its title's, for what's named by it. `under`: a line that belongs to the title. */
export default function CheckoutCard({ id, title, under, children }: { id: string; title: string; under?: ReactNode; children: ReactNode }) {
  return (
    <Card as="section" kind="flat" className="space-y-4 p-6" aria-labelledby={id}>
      <div className="space-y-2">
        <Title as="h2" look="part" id={id}>
          {title}
        </Title>
        {under && <p className="text-sm">{under}</p>}
      </div>
      {children}
    </Card>
  );
}
