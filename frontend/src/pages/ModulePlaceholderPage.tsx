import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import type { NavItem } from "@/components/layout/navConfig";
import { Badge, Button, Card } from "@/components/ui/primitives";

export function ModulePlaceholderPage({ item }: { item: NavItem }) {
  const Icon = item.icon;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {item.label}
            </h1>
            <Badge variant="accent">Phase {item.phase}</Badge>
          </div>
          <p className="mt-1 text-xs text-secondary">{item.description}</p>
        </div>
      </div>

      <Card className="flex flex-col items-center justify-center p-12 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <Icon className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-foreground">
          {item.label} database schema is ready
        </h2>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-secondary">
          The PostgreSQL tables and navigation route for <strong>{item.label}</strong> are
          provisioned in Phase 1. Interactive workflows and full CRUD APIs for this module are
          scheduled for <strong>Phase {item.phase}</strong> of the development roadmap.
        </p>
        <Link to="/" className="mt-5">
          <Button variant="secondary" size="sm">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Button>
        </Link>
      </Card>
    </div>
  );
}
