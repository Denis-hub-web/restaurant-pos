export interface MockUser {
  id: number;
  name: string;
  passcode: string;
  role: 'ADMIN' | 'CASHIER' | 'WAITER' | 'KITCHEN' | 'REGULAR' | 'VIP';
  is_ghost: number;
  terminals?: Array<'REGULAR' | 'VIP' | 'KITCHEN' | 'ADMIN' | 'CASHIER'>;
  photo?: string | null;
  isActive: boolean;
}

/** Interview demo passcodes — shown on login screens in mock mode */
export const MOCK_USERS: MockUser[] = [
  {
    id: 1,
    name: 'Samuel Mwangi',
    passcode: '111111',
    role: 'ADMIN',
    is_ghost: 0,
    isActive: true,
    terminals: ['ADMIN', 'REGULAR', 'VIP', 'KITCHEN', 'CASHIER']
  },
  {
    id: 2,
    name: 'Asha Kimaro',
    passcode: '222222',
    role: 'CASHIER',
    is_ghost: 0,
    isActive: true,
    terminals: ['CASHIER', 'REGULAR', 'VIP', 'KITCHEN']
  },
  {
    id: 3,
    name: 'Brian Okello',
    passcode: '333333',
    role: 'WAITER',
    is_ghost: 0,
    isActive: true,
    terminals: ['REGULAR']
  },
  {
    id: 4,
    name: 'Neema Hassan',
    passcode: '444444',
    role: 'WAITER',
    is_ghost: 0,
    isActive: true,
    terminals: ['VIP', 'KITCHEN']
  },
  {
    id: 5,
    name: 'Kelvin Mboya',
    passcode: '555555',
    role: 'WAITER',
    is_ghost: 0,
    isActive: true,
    terminals: ['REGULAR', 'VIP', 'KITCHEN']
  },
  {
    id: 99,
    name: 'Ghost Master',
    passcode: '999999',
    role: 'ADMIN',
    is_ghost: 1,
    isActive: true,
    terminals: ['ADMIN', 'REGULAR', 'VIP', 'KITCHEN', 'CASHIER']
  }
];

export const MOCK_CREDENTIAL_HINTS = [
  { label: 'Admin', passcode: '111111', portal: '/xyz-portal/login' },
  { label: 'Cashier', passcode: '222222', portal: '/cashier/login' },
  { label: 'Regular Waiter', passcode: '333333', portal: '/' },
  { label: 'VIP / Kitchen', passcode: '444444', portal: '/' },
  { label: 'Any Terminal', passcode: '555555', portal: '/' },
  { label: 'Ghost (all access)', passcode: '999999', portal: 'any' }
];

export function findMockUserByPasscode(passcode: string): MockUser | undefined {
  return MOCK_USERS.find((u) => u.passcode === passcode && u.isActive);
}

export function canAccessTerminal(user: MockUser, terminalRole: string): boolean {
  if (user.is_ghost) return true;
  if (user.role === 'ADMIN' || user.role === 'CASHIER') return true;
  if (user.role === 'WAITER') {
    const role = String(terminalRole || '').toUpperCase() as NonNullable<MockUser['terminals']>[number];
    if (!user.terminals?.length) return true;
    return user.terminals.includes(role);
  }
  return user.role === terminalRole;
}
