import { PropertyInvestmentController } from './property-investment.controller';

describe('PropertyInvestmentController', () => {
  let controller: PropertyInvestmentController;
  let service: Record<string, jest.Mock>;
  const user = { id: 'owner-1', role: 'landlord' };

  beforeEach(() => {
    service = {
      createValuation: jest.fn().mockResolvedValue({ id: 'v-1' }),
      listValuations: jest.fn().mockResolvedValue({ data: [], meta: {} }),
      deleteValuation: jest.fn().mockResolvedValue({ message: 'deleted' }),
      createExpense: jest.fn().mockResolvedValue({ id: 'e-1' }),
      listExpenses: jest.fn().mockResolvedValue({ data: [], meta: {} }),
      deleteExpense: jest.fn().mockResolvedValue({ message: 'deleted' }),
      createIncome: jest.fn().mockResolvedValue({ id: 'i-1' }),
      listIncome: jest.fn().mockResolvedValue({ data: [], meta: {} }),
      deleteIncome: jest.fn().mockResolvedValue({ message: 'deleted' }),
      getMetrics: jest.fn().mockResolvedValue({ property_id: 'p-1' }),
    };
    controller = new PropertyInvestmentController(service as any);
  });

  it('delegates CRUD and metrics calls with authenticated user context', async () => {
    const query: any = { page: 1, limit: 20 };
    const valuation: any = { value: '50000000', valued_on: '2026-01-01', source: 'owner_estimate' };
    const expense: any = { amount: '1000', category: 'maintenance', incurred_on: '2026-01-01' };
    const income: any = { amount: '10000', received_on: '2026-01-01', period_start: '2026-01-01', period_end: '2026-01-31' };

    await controller.createValuation(user, 'p-1', valuation);
    await controller.listValuations(user, 'p-1', query);
    await controller.deleteValuation(user, 'p-1', 'v-1');
    await controller.createExpense(user, 'p-1', expense);
    await controller.listExpenses(user, 'p-1', query);
    await controller.deleteExpense(user, 'p-1', 'e-1');
    await controller.createIncome(user, 'p-1', income);
    await controller.listIncome(user, 'p-1', query);
    await controller.deleteIncome(user, 'p-1', 'i-1');
    await controller.getMetrics(user, 'p-1', query);

    expect(service.createValuation).toHaveBeenCalledWith('p-1', user, valuation);
    expect(service.listValuations).toHaveBeenCalledWith('p-1', user, query);
    expect(service.deleteValuation).toHaveBeenCalledWith('p-1', 'v-1', user);
    expect(service.createExpense).toHaveBeenCalledWith('p-1', user, expense);
    expect(service.deleteExpense).toHaveBeenCalledWith('p-1', 'e-1', user);
    expect(service.createIncome).toHaveBeenCalledWith('p-1', user, income);
    expect(service.deleteIncome).toHaveBeenCalledWith('p-1', 'i-1', user);
    expect(service.getMetrics).toHaveBeenCalledWith('p-1', user, query);
  });
});