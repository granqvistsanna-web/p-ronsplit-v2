import { useState, useMemo, useCallback } from "react";
import { ChevronDown } from "lucide-react";
import { toKronor } from "@/lib/currency";
import { HeaderMenu } from "@/components/HeaderMenu";
import { AddFab } from "@/components/AddFab";
import { AddTransactionModal } from "@/components/AddTransactionModal";
import { EditExpenseModal } from "@/components/EditExpenseModal";
import { EditIncomeModal } from "@/components/EditIncomeModal";
import { ImportModal } from "@/components/ImportModal";
import { SwishModal } from "@/components/SwishModal";
import { BalanceCard } from "@/components/BalanceCard";
import { MemberSummaryCard } from "@/components/MemberSummaryCard";
import { GroupSelector } from "@/components/GroupSelector";
import { Confetti } from "@/components/Confetti";
import { SuccessAnimation } from "@/components/SuccessAnimation";
import {
  DashboardSkeleton,
  HeroSummaryCard,
  LatestActivitiesCard,
  EmptyHouseholdState,
} from "@/components/dashboard";
import { useGroups } from "@/hooks/useGroups";
import { useExpenses, Expense } from "@/hooks/useExpenses";
import { useIncomes, Income, IncomeInput } from "@/hooks/useIncomes";
import { useSettlements, Settlement } from "@/hooks/useSettlements";
import { useAuth } from "@/hooks/useAuth";
import { usePeriods, isDateInPeriod } from "@/hooks/usePeriods";
import { useCountAnimation } from "@/hooks/useCountAnimation";
import { useSidebar } from "@/hooks/useSidebar";
import { useCelebration } from "@/hooks/useCelebration";
import { toast } from "sonner";

const Index = () => {
  const { user } = useAuth();
  const { household, allGroups, loading: householdLoading, selectGroup } = useGroups();
  const { sidebarWidth } = useSidebar();
  const { celebration, celebrateConfetti, celebrateSuccess, celebrateParty } = useCelebration();

  const {
    expenses,
    loading: expensesLoading,
    addExpense,
    addExpenses,
    updateExpense,
    deleteExpense,
  } = useExpenses({ groupId: household?.id || '' });

  const {
    incomes,
    loading: incomesLoading,
    addIncome,
    addIncomes,
    updateIncome,
    deleteIncome,
  } = useIncomes({ groupId: household?.id || '' });

  const {
    settlements,
    loading: settlementsLoading,
    addSettlement,
  } = useSettlements(household?.id);

  // Collect all transaction dates for period computation
  const transactionDates = useMemo(() => [
    ...expenses.map(e => e.date),
    ...incomes.map(i => i.date),
    ...settlements.map(s => s.date),
  ], [expenses, incomes, settlements]);

  const {
    periods,
    selectedPeriod,
    selectPeriod,
  } = usePeriods({
    transactionDates,
    monthStartDay: household?.month_start_day,
  });

  const [isSettling, setIsSettling] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isSwishModalOpen, setIsSwishModalOpen] = useState(false);
  const [isEditExpenseModalOpen, setIsEditExpenseModalOpen] = useState(false);
  const [isEditIncomeModalOpen, setIsEditIncomeModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editingIncome, setEditingIncome] = useState<Income | null>(null);
  const [activitiesLimit, setActivitiesLimit] = useState(5);

  const loading = householdLoading || expensesLoading || incomesLoading || settlementsLoading;

  // Filter expenses and incomes by selected period
  const filteredExpenses = useMemo(() => {
    if (!selectedPeriod) return expenses;
    return expenses.filter(expense => isDateInPeriod(expense.date, selectedPeriod));
  }, [expenses, selectedPeriod]);

  const filteredIncomes = useMemo(() => {
    if (!selectedPeriod) return incomes;
    return incomes.filter(income => isDateInPeriod(income.date, selectedPeriod));
  }, [incomes, selectedPeriod]);

  // Calculate totals
  const totals = useMemo(() => {
    const totalExpenses = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
    const totalIncomes = filteredIncomes.filter(i => i.included_in_split).reduce((sum, i) => sum + toKronor(i.amount), 0);
    const netto = totalIncomes - totalExpenses;
    return { totalExpenses, totalIncomes, netto };
  }, [filteredExpenses, filteredIncomes]);

  // Calculate percentages for visual bar
  const visualPercentages = useMemo(() => {
    const total = totals.totalIncomes + totals.totalExpenses;
    if (total === 0) return { incomeWidth: 50, expenseWidth: 50 };
    const incomeWidth = (totals.totalIncomes / total) * 100;
    const expenseWidth = (totals.totalExpenses / total) * 100;
    return { incomeWidth, expenseWidth };
  }, [totals]);

  // Animated percentages for bars
  const animatedIncomeWidth = useCountAnimation(visualPercentages.incomeWidth, { duration: 1200, delay: 150 });
  const animatedExpenseWidth = useCountAnimation(visualPercentages.expenseWidth, { duration: 1200, delay: 200 });

  // Combine and sort latest activities
  const allActivities = useMemo(() => {
    const items: Array<{ type: 'expense' | 'income' | 'settlement'; data: Expense | Income | Settlement; date: string }> = [];

    filteredExpenses.forEach(expense => {
      items.push({ type: 'expense', data: expense, date: expense.date });
    });

    filteredIncomes.forEach(income => {
      items.push({ type: 'income', data: income, date: income.date });
    });

    settlements.filter(s => selectedPeriod ? isDateInPeriod(s.date, selectedPeriod) : true).forEach(settlement => {
      items.push({ type: 'settlement', data: settlement, date: settlement.date });
    });

    return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [filteredExpenses, filteredIncomes, settlements, selectedPeriod]);

  const latestActivities = useMemo(() => allActivities.slice(0, activitiesLimit), [allActivities, activitiesLimit]);
  const hasMoreActivities = allActivities.length > activitiesLimit;

  // Handlers
  const handleAddExpense = useCallback(async (newExpense: {
    group_id: string;
    amount: number;
    paid_by: string;
    category: string;
    description: string;
    date: string;
  }) => {
    await addExpense(newExpense);
    celebrateSuccess();
  }, [addExpense, celebrateSuccess]);

  const handleAddIncome = useCallback(async (newIncome: IncomeInput) => {
    const result = await addIncome(newIncome);
    celebrateSuccess();
    return result;
  }, [addIncome, celebrateSuccess]);

  const handleImportExpenses = useCallback(async (newExpenses: {
    group_id: string;
    amount: number;
    paid_by: string;
    category: string;
    description: string;
    date: string;
  }[]) => {
    await addExpenses(newExpenses);
  }, [addExpenses]);

  const handleImportIncomes = useCallback(async (newIncomes: IncomeInput[]) => {
    await addIncomes(newIncomes);
  }, [addIncomes]);

  const handleSettle = useCallback(async (fromUser: string, toUser: string, amount: number, date?: string) => {
    if (!household?.id) return;
    setIsSettling(true);
    try {
      const result = await addSettlement({
        group_id: household.id,
        from_user: fromUser,
        to_user: toUser,
        amount,
        date,
      });
      if (result) {
        celebrateConfetti();
        celebrateParty("Avräkning klar! 🎉");
        toast.success("Avräkning registrerad!");
      } else {
        toast.error("Kunde inte registrera avräkning");
      }
    } catch (error) {
      console.error("Settlement failed:", error);
      toast.error("Kunde inte registrera avräkning");
    } finally {
      setIsSettling(false);
    }
  }, [household?.id, addSettlement, celebrateConfetti, celebrateParty]);

  const handleEditExpense = useCallback((expense: Expense) => {
    setEditingExpense(expense);
    setIsEditExpenseModalOpen(true);
  }, []);

  const handleEditIncome = useCallback((income: Income) => {
    setEditingIncome(income);
    setIsEditIncomeModalOpen(true);
  }, []);

  // Loading state
  if (loading) {
    return <DashboardSkeleton sidebarWidth={sidebarWidth} />;
  }

  // No household state
  if (!household) {
    return <EmptyHouseholdState sidebarWidth={sidebarWidth} />;
  }

  return (
    <>
      {/* Celebration animations */}
      <Confetti isActive={celebration.isActive && celebration.type === "confetti"} />
      <SuccessAnimation
        isVisible={celebration.isActive && celebration.type === "success"}
        type="check"
      />
      <SuccessAnimation
        isVisible={celebration.isActive && celebration.type === "party"}
        type="party"
        message={celebration.message}
      />
      
      <div className={`pt-14 lg:pt-0 ${sidebarWidth} transition-all duration-300`}>
      <main className="container max-w-6xl py-6 px-4 sm:px-6 pb-6 lg:pb-8">
        {/* Header */}
        <div className="mb-6 animate-fade-in">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-heading text-xl sm:text-2xl">Hem</h1>
            <div className="flex items-center gap-2">
              <GroupSelector
                groups={allGroups}
                selectedGroupId={household.id}
                onSelectGroup={selectGroup}
              />
              <HeaderMenu
                onImportClick={() => setIsImportModalOpen(true)}
                onSwishClick={() => setIsSwishModalOpen(true)}
              />
            </div>
          </div>
        </div>

        {/* Hero Summary Card */}
        <HeroSummaryCard
          totalIncomes={totals.totalIncomes}
          totalExpenses={totals.totalExpenses}
          netto={totals.netto}
          animatedIncomeWidth={animatedIncomeWidth}
          animatedExpenseWidth={animatedExpenseWidth}
          periods={periods}
          selectedPeriod={selectedPeriod}
          onSelectPeriod={selectPeriod}
        />

        {/* Member summary */}
        <div className="mb-8 animate-fade-in" style={{ animationDelay: '60ms' }}>
          <MemberSummaryCard
            expenses={filteredExpenses}
            incomes={filteredIncomes}
            members={household.members}
            onEditExpense={handleEditExpense}
            onEditIncome={handleEditIncome}
            currentUserId={user?.id}
          />
        </div>

        {/* Balance section */}
        <div className="mb-8 animate-fade-in" style={{ animationDelay: '80ms' }}>
          <BalanceCard
            expenses={filteredExpenses}
            incomes={filteredIncomes}
            members={household.members}
            settlements={settlements}
            selectedPeriod={selectedPeriod}
            onSettle={handleSettle}
            isSettling={isSettling}
          />
        </div>

        {/* Latest activities */}
        <LatestActivitiesCard
          activities={latestActivities}
          members={household.members}
          userId={user?.id}
          onEditExpense={handleEditExpense}
          onEditIncome={handleEditIncome}
          onAddClick={() => setIsAddModalOpen(true)}
        />
        {hasMoreActivities && (
          <div className="flex justify-center mt-3">
            <button
              onClick={() => setActivitiesLimit(prev => prev + 5)}
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors px-4 py-2 rounded-md hover:bg-accent"
            >
              Visa fler
              <ChevronDown size={16} />
            </button>
          </div>
        )}
      </main>

      {/* Add FAB */}
      <AddFab onClick={() => setIsAddModalOpen(true)} />

      {/* Modals - lazy loaded to reduce memory usage */}
      {isAddModalOpen && (
        <AddTransactionModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onAddExpense={handleAddExpense}
          onAddIncome={handleAddIncome}
          groupId={household.id}
          members={household.members}
          defaultType="expense"
        />
      )}

      {isImportModalOpen && (
        <ImportModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          onImportExpenses={handleImportExpenses}
          onImportIncomes={handleImportIncomes}
          groupId={household.id}
          currentUserId={user?.id || ""}
        />
      )}

      {isSwishModalOpen && (
        <SwishModal
          isOpen={isSwishModalOpen}
          onClose={() => setIsSwishModalOpen(false)}
          onSubmit={handleSettle}
          members={household.members}
          currentUserId={user?.id || ""}
        />
      )}

      {isEditExpenseModalOpen && (
        <EditExpenseModal
          isOpen={isEditExpenseModalOpen}
          onClose={() => {
            setIsEditExpenseModalOpen(false);
            setEditingExpense(null);
          }}
          onSave={async (updatedExpense) => {
            await updateExpense(updatedExpense.id, {
              amount: updatedExpense.amount,
              category: updatedExpense.category,
              description: updatedExpense.description,
              date: updatedExpense.date,
              splits: updatedExpense.splits ?? null,
            });
            setIsEditExpenseModalOpen(false);
            setEditingExpense(null);
          }}
          onDelete={async (expenseId) => {
            await deleteExpense(expenseId);
            setIsEditExpenseModalOpen(false);
            setEditingExpense(null);
          }}
          expense={editingExpense}
          members={household.members}
        />
      )}

      {isEditIncomeModalOpen && (
        <EditIncomeModal
          isOpen={isEditIncomeModalOpen}
          onClose={() => {
            setIsEditIncomeModalOpen(false);
            setEditingIncome(null);
          }}
          onSave={async (updatedIncome) => {
            await updateIncome(updatedIncome.id, {
              amount: updatedIncome.amount,
              type: updatedIncome.type,
              note: updatedIncome.note,
              date: updatedIncome.date,
              repeat: updatedIncome.repeat,
              included_in_split: updatedIncome.included_in_split,
              recipient: updatedIncome.recipient,
            });
            setIsEditIncomeModalOpen(false);
            setEditingIncome(null);
          }}
          onDelete={async (incomeId) => {
            await deleteIncome(incomeId);
            setIsEditIncomeModalOpen(false);
            setEditingIncome(null);
          }}
          income={editingIncome}
          members={household.members}
        />
      )}
    </div>
    </>
  );
};

export default Index;
