import { notFound } from "next/navigation";
import { getInvite, listOf } from "@/lib/backend/server";
import { BudgetClient } from "@/components/dashboard/BudgetClient";
import type { Expense } from "@/lib/types";

export default async function BudgetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await getInvite(id);
  if (!inv) notFound();
  const expenses = await listOf(id, "expenses");
  return <BudgetClient inviteId={id} expenses={(expenses ?? []) as Expense[]} totalBudget={inv.total_budget} categoryBudgets={inv.category_budgets ?? {}} />;
}
