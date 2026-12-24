import { Card, CardContent, CardHeader, CardTitle } from "@packages/ui/components/card";

interface PlannedCardProps {
  plans: readonly string[];
  title: string;
}

export const PlannedCard = ({ plans, title }: PlannedCardProps) => (
  <Card className="max-w-xl">
    <CardHeader>
      <CardTitle>{title}</CardTitle>
    </CardHeader>
    <CardContent>
      <ul className="list-disc space-y-2 ps-5 text-sm marker:text-muted-foreground">
        {plans.map((plan) => (
          <li key={plan}>{plan}</li>
        ))}
      </ul>
    </CardContent>
  </Card>
);
