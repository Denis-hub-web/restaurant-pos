import React, { useEffect, useMemo, useRef, useState } from 'react';
import { API_ENDPOINTS } from '../config/api';
import { getBusinessDayRange } from '../utils/businessDay';

type TerminalRole = 'REGULAR' | 'VIP' | 'KITCHEN';

type MenuItemLike = {
    id: number;
    name: string;
    category?: string;
};

type GroupItem = {
    item_id: number | null;
    item_name: string;
};

type CustomGroup = {
    id: number;
    name: string;
    created_at?: string;
    updated_at?: string;
    items: GroupItem[];
};

type SummaryItem = {
    item_id?: number | null;
    item_name: string;
    qty: number;
    amount: number;
};

type StaffSummary = {
    waiter_name: string;
    qty: number;
    amount: number;
};

type PerItemStaffMap = Record<string, StaffSummary[]>;

type SummaryResponse = {
    success: boolean;
    error?: string;
    group: { id: number; name: string };
    start: string | null;
    end: string | null;
    terminalRole: string;
    items: SummaryItem[];
    totals: { qty: number; amount: number };
    byStaff: StaffSummary[];
    perItemStaff: PerItemStaffMap;
    topPerformer: { waiter_name: string; amount: number; qty: number } | null;
};

type SummaryMode = 'GROUP' | 'GENERAL';

const width = 32;
const headerDivider = '='.repeat(width);
const divider = '-'.repeat(width);

const safe = (s: string) => String(s || '').slice(0, width);
const padRight = (s: string, n: number) => (String(s || '') + ' '.repeat(n)).slice(0, n);
const padLeft = (s: string, n: number) => (' '.repeat(n) + String(s || '')).slice(-n);
const formatMoney = (n: number) => Math.round(Number(n || 0)).toLocaleString();

const buildChit = (payload: {
    terminal: TerminalRole;
    groupName: string;
    periodLabel: string;
    generatedLabel: string;
    items: SummaryItem[];
    totals: { qty: number; amount: number };
    byStaff: StaffSummary[];
    perItemStaff: PerItemStaffMap;
    topPerformer: { waiter_name: string; amount: number; qty: number } | null;
    simple?: boolean;
}) => {
    const lines: string[] = [];

    lines.push(headerDivider);
    lines.push(safe('TRIPLE NINE POS'));
    lines.push(safe('CUSTOM STOCK SUMMARY'));
    lines.push(headerDivider);

    lines.push(safe(`GROUP: ${payload.groupName}`));
    lines.push(safe(`PERIOD: ${payload.periodLabel}`));
    lines.push(safe('SOURCE: KITCHEN_PRINT'));
    lines.push(safe(`TERMINAL: ${payload.terminal}`));
    lines.push(safe(`GENERATED: ${payload.generatedLabel}`));
    lines.push(divider);

    lines.push(safe(`${padRight('ITEM', 18)}${padLeft('QTY', 6)}${padLeft('AMT', 8)}`));
    lines.push(divider);

    for (const it of payload.items || []) {
        const itemName = safe(String(it.item_name || '').toUpperCase());
        const qty = padLeft(String(Math.round(Number(it.qty || 0))), 6);
        const amt = padLeft(formatMoney(Number(it.amount || 0)), 8);
        const name = padRight(itemName, 18);
        lines.push(safe(`${name}${qty}${amt}`));
    }

    lines.push(divider);
    lines.push(safe(`${padRight('GROUP TOTAL:', 18)}${padLeft(String(Math.round(Number(payload.totals.qty || 0))), 6)}${padLeft(formatMoney(Number(payload.totals.amount || 0)), 8)}`));
    lines.push(divider);
    if (!payload.simple) {
        lines.push(safe('BY STAFF (TOTAL AMT)'));
        lines.push(divider);
        for (const sRow of payload.byStaff || []) {
            const nm = padRight(String(sRow.waiter_name || '').toUpperCase(), 18);
            const amt = padLeft(formatMoney(Number(sRow.amount || 0)), 14);
            lines.push(safe(`${nm}${amt}`));
        }

        lines.push(divider);
        lines.push(safe('TOP ITEMS BY STAFF'));
        lines.push(divider);

        const itemKeys = Object.keys(payload.perItemStaff || {});
        for (const itemKey of itemKeys) {
            const keyAsId = Number(itemKey);
            const resolvedName = Number.isFinite(keyAsId)
                ? (payload.items || []).find((it) => Number(it.item_id) === keyAsId)?.item_name
                : undefined;
            const label = resolvedName || itemKey;
            lines.push(safe(`${safe(String(label || '').toUpperCase())}:`));

            const staffRows = payload.perItemStaff[itemKey] || [];
            for (const st of staffRows) {
                const nm = padRight(String(st.waiter_name || '').toUpperCase(), 10);
                const qty = padLeft(String(Math.round(Number(st.qty || 0))), 3);
                const amt = padLeft(formatMoney(Number(st.amount || 0)), 8);
                lines.push(safe(`  ${nm}${qty}${amt}`));
            }
        }

        if (payload.topPerformer) {
            lines.push(divider);
            lines.push(safe('TOP PERFORMER:'));
            lines.push(safe(`${payload.topPerformer.waiter_name}`.toUpperCase()));
            lines.push(safe(`AMT: ${formatMoney(payload.topPerformer.amount)}  QTY: ${Math.round(Number(payload.topPerformer.qty || 0))}`));
            lines.push(safe(`CONGRATS ${payload.topPerformer.waiter_name}`.toUpperCase()));
        }
    }

    lines.push(headerDivider);
    lines.push(safe('END'));
    lines.push(headerDivider);
    return lines.join('\n');
};

const toDateInputValue = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const CustomStockSummaryModal: React.FC<{
    open: boolean;
    onClose: () => void;
    variant?: 'modal' | 'page';
    terminalRole?: TerminalRole;
    items: MenuItemLike[];
    silentPrint: (text: string, target: TerminalRole) => Promise<boolean>;
}> = ({ open, onClose, variant = 'modal', terminalRole, items, silentPrint }) => {
    const business = getBusinessDayRange();

    const [groups, setGroups] = useState<CustomGroup[]>([]);
    const [loadingGroups, setLoadingGroups] = useState(false);
    const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
    const [creatingName, setCreatingName] = useState('');
    const [busy, setBusy] = useState(false);

    const [summaryMode, setSummaryMode] = useState<SummaryMode>('GROUP');
    const [simpleView, setSimpleView] = useState(false);

    const [itemSearch, setItemSearch] = useState('');
    const [selectedItemIds, setSelectedItemIds] = useState<Set<number>>(new Set());

    const [startDate, setStartDate] = useState(toDateInputValue(new Date(business.start)));
    const [endDate, setEndDate] = useState(toDateInputValue(new Date(business.start)));
    const [summaryTerminalFilter, setSummaryTerminalFilter] = useState<'ALL' | TerminalRole>('ALL');
    const [printTarget, setPrintTarget] = useState<TerminalRole>('REGULAR');

    const [summary, setSummary] = useState<SummaryResponse | null>(null);
    const summaryAbortRef = useRef<AbortController | null>(null);

    const selectedGroup = useMemo(() => groups.find((g) => g.id === selectedGroupId) || null, [groups, selectedGroupId]);
    const filteredItems = useMemo(() => {
        const q = itemSearch.trim().toLowerCase();
        const list = (items || []).slice();
        if (!q) return list;
        return list.filter((i) => String(i.name || '').toLowerCase().includes(q));
    }, [items, itemSearch]);

    const refreshGroups = async () => {
        setLoadingGroups(true);
        try {
            const resp = await fetch(`${API_ENDPOINTS.v2}/custom-stock-groups`);
            const data = await resp.json();
            if (data.success) {
                setGroups(data.groups || []);
            }
        } catch (e) {
            console.error('Failed to load custom stock groups:', e);
        } finally {
            setLoadingGroups(false);
        }
    };

    useEffect(() => {
        if (!open) return;
        refreshGroups();
        setSummary(null);
    }, [open]);

    useEffect(() => {
        if (!open) return;
        if (terminalRole) {
            setSummaryTerminalFilter(terminalRole);
            setPrintTarget(terminalRole);
        }
    }, [open, terminalRole]);

    useEffect(() => {
        if (!selectedGroup) {
            setSelectedItemIds(new Set());
            return;
        }
        const next = new Set<number>();
        for (const gi of selectedGroup.items || []) {
            const raw = gi?.item_id;
            const id = raw === null || raw === undefined ? null : Number(raw);
            if (id !== null && Number.isFinite(id)) {
                next.add(id);
                continue;
            }
            const nm = String(gi?.item_name || '').trim().toLowerCase();
            if (!nm) continue;
            const found = (items || []).find((it) => String(it.name || '').trim().toLowerCase() === nm);
            if (found?.id !== undefined && Number.isFinite(Number(found.id))) next.add(Number(found.id));
        }
        setSelectedItemIds(next);
        setSummary(null);
    }, [selectedGroup, items]);

    useEffect(() => {
        setSummary(null);
    }, [summaryMode, simpleView]);

    const createGroup = async () => {
        const nm = creatingName.trim();
        if (!nm) return;
        setBusy(true);
        try {
            const resp = await fetch(`${API_ENDPOINTS.v2}/custom-stock-groups`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: nm })
            });
            const data = await resp.json();
            if (!data.success) {
                alert(data.error || 'Failed to create group');
                return;
            }
            setCreatingName('');
            await refreshGroups();
            setSelectedGroupId(data.group?.id ?? null);
        } catch (e) {
            console.error('Failed to create group:', e);
            alert('Failed to create group');
        } finally {
            setBusy(false);
        }
    };

    const deleteGroup = async () => {
        if (!selectedGroupId) return;
        if (!window.confirm('Delete this group?')) return;
        setBusy(true);
        try {
            const resp = await fetch(`${API_ENDPOINTS.v2}/custom-stock-groups/${selectedGroupId}`, { method: 'DELETE' });
            const data = await resp.json();
            if (!data.success) {
                alert(data.error || 'Failed to delete group');
                return;
            }
            setSelectedGroupId(null);
            setSummary(null);
            await refreshGroups();
        } catch (e) {
            console.error('Failed to delete group:', e);
            alert('Failed to delete group');
        } finally {
            setBusy(false);
        }
    };

    const saveGroupItems = async () => {
        if (!selectedGroupId) return;
        const payloadItems = Array.from(selectedItemIds.values())
            .map((id) => {
                const found = (items || []).find((i) => Number(i.id) === Number(id));
                if (!found) return null;
                return { item_id: Number(found.id), item_name: String(found.name || '') };
            })
            .filter(Boolean);

        setBusy(true);
        try {
            const resp = await fetch(`${API_ENDPOINTS.v2}/custom-stock-groups/${selectedGroupId}/items`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ items: payloadItems })
            });
            const data = await resp.json();
            if (!data.success) {
                alert(data.error || 'Failed to save items');
                return;
            }
            await refreshGroups();
            alert('Saved!');
        } catch (e) {
            console.error('Failed to save group items:', e);
            alert('Failed to save items');
        } finally {
            setBusy(false);
        }
    };

    const loadSummary = async (opts?: { silent?: boolean }) => {
        if (!selectedGroupId) {
            if (summaryMode === 'GROUP') {
                alert('Select a group first.');
                return;
            }
        }

        summaryAbortRef.current?.abort();
        const ac = new AbortController();
        summaryAbortRef.current = ac;

        setBusy(true);
        try {
            let url: URL;
            if (summaryMode === 'GENERAL') {
                if (summaryTerminalFilter === 'ALL') {
                    alert('Choose REGULAR, VIP, or KITCHEN for General Summary.');
                    return;
                }
                url = new URL(`${API_ENDPOINTS.v2}/custom-stock-summary-general`);
                url.searchParams.set('terminalRole', summaryTerminalFilter);
                url.searchParams.set('startDate', startDate);
                url.searchParams.set('endDate', endDate);
            } else {
                url = new URL(`${API_ENDPOINTS.v2}/custom-stock-summary`);
                url.searchParams.set('groupId', String(selectedGroupId));
                url.searchParams.set('terminalRole', summaryTerminalFilter);
                url.searchParams.set('startDate', startDate);
                url.searchParams.set('endDate', endDate);
            }

            const resp = await fetch(url.toString(), { signal: ac.signal });
            const data: SummaryResponse = await resp.json();
            if (!data.success) {
                if (!opts?.silent) alert((data as any).error || 'Failed to load summary');
                return;
            }
            setSummary(data);
        } catch (e: any) {
            if (e && (e.name === 'AbortError' || e.code === 20)) return;
            console.error('Failed to load summary:', e);
            if (!opts?.silent) alert('Failed to load summary');
        } finally {
            if (summaryAbortRef.current === ac) summaryAbortRef.current = null;
            setBusy(false);
        }
    };

    const printSummary = async () => {
        if (!summary) {
            alert('Load a summary first.');
            return;
        }
        try {
            const groupItemIds = (selectedGroup?.items || [])
                .map((i) => (i?.item_id === null || i?.item_id === undefined ? null : Number(i.item_id)))
                .filter((v) => v !== null && Number.isFinite(v as number)) as number[];

            const summaryById = new Map(
                (summary.items || []).map((i) => {
                    const id = i.item_id === null || i.item_id === undefined ? null : Number(i.item_id);
                    return [id !== null && Number.isFinite(id) ? id : String(i.item_name || ''), i] as const;
                })
            );

            const itemsForPrint: SummaryItem[] = groupItemIds.length
                ? groupItemIds.map((id) => {
                    const found = summaryById.get(id);
                    if (found) return found;
                    const name = (items || []).find((it) => Number(it.id) === Number(id))?.name || String(id);
                    return { item_id: id, item_name: String(name), qty: 0, amount: 0 };
                })
                : (summary.items || []);

            const periodLabel = `${startDate} to ${endDate}`;
            const generatedLabel = new Date().toLocaleString();
            const chit = buildChit({
                terminal: printTarget,
                groupName: String(summary.group?.name || 'GROUP'),
                periodLabel,
                generatedLabel: new Date().toLocaleString(),
                items: itemsForPrint,
                totals: summary.totals || { qty: 0, amount: 0 },
                byStaff: summary.byStaff || [],
                perItemStaff: summary.perItemStaff || {},
                topPerformer: summary.topPerformer || null,
                simple: simpleView || summaryMode === 'GENERAL'
            });

            const ok = await silentPrint(chit, printTarget);
            if (ok) alert('Printed successfully');
        } catch (e) {
            console.error('Failed to print summary:', e);
            alert('Print failed');
        }
    };

    if (!open) return null;

    const Container: React.FC<{ children: React.ReactNode }> = ({ children }) => {
        if (variant === 'page') {
            return <div className="w-full min-h-[calc(100vh-120px)] bg-white border border-gray-200 rounded-xl overflow-hidden flex flex-col">{children}</div>;
        }
        return (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-2 sm:p-4">
                <div className="bg-white rounded-xl md:rounded-2xl shadow-2xl w-full max-w-6xl max-h-[95vh] md:max-h-[90vh] overflow-hidden flex flex-col">
                    {children}
                </div>
            </div>
        );
    };

    return (
        <Container>
            <div className="px-3 sm:px-6 md:px-8 py-4 md:py-6 border-b border-gray-200 bg-gradient-to-r from-emerald-600 to-emerald-700 text-white">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-lg sm:text-xl md:text-2xl font-bold">Custom Stock Summary</h2>
                        <p className="text-emerald-100 text-xs md:text-sm hidden sm:block">Kitchen Print Summary & Staff Performance</p>
                    </div>
                    <button onClick={onClose} className="text-white hover:bg-white hover:bg-opacity-20 rounded-lg p-2 transition-all">{variant === 'page' ? 'Back' : 'Close'}</button>
                </div>
            </div>

            <div className="px-3 sm:px-6 md:px-8 py-3 md:py-4 bg-gray-50 border-b border-gray-200">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 md:gap-4">
                    <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Group</label>
                        <div className="flex gap-2">
                            <select
                                value={selectedGroupId ?? ''}
                                onChange={(e) => setSelectedGroupId(e.target.value ? Number(e.target.value) : null)}
                                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                            >
                                <option value="">Select group</option>
                                {groups.map((g) => (
                                    <option key={g.id} value={g.id}>{g.name}</option>
                                ))}
                            </select>
                            <button
                                onClick={refreshGroups}
                                disabled={loadingGroups}
                                className="px-3 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-100 disabled:opacity-50"
                            >
                                Refresh
                            </button>
                            <button
                                onClick={deleteGroup}
                                disabled={!selectedGroupId || busy}
                                className="px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
                            >
                                Delete
                            </button>
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Start date</label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => {
                                setStartDate(e.target.value);
                                setSummary(null);
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">End date</label>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => {
                                setEndDate(e.target.value);
                                setSummary(null);
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Summary Terminal</label>
                        <select
                            value={summaryTerminalFilter}
                            onChange={(e) => {
                                setSummaryTerminalFilter(e.target.value as any);
                                setSummary(null);
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                        >
                            <option value="ALL">ALL</option>
                            <option value="REGULAR">REGULAR</option>
                            <option value="VIP">VIP</option>
                            <option value="KITCHEN">KITCHEN</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Mode</label>
                        <select
                            value={summaryMode}
                            onChange={(e) => {
                                setSummaryMode(e.target.value as SummaryMode);
                                setSummary(null);
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                        >
                            <option value="GROUP">GROUP (Selected Items)</option>
                            <option value="GENERAL">GENERAL (All Items)</option>
                        </select>
                    </div>

                    <div className="flex items-end">
                        <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700">
                            <input
                                type="checkbox"
                                checked={simpleView}
                                onChange={(e) => {
                                    setSimpleView(e.target.checked);
                                    setSummary(null);
                                }}
                            />
                            Simple (no staff details)
                        </label>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Print Target</label>
                        <select
                            value={printTarget}
                            onChange={(e) => setPrintTarget(e.target.value as TerminalRole)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                        >
                            <option value="REGULAR">REGULAR</option>
                            <option value="VIP">VIP</option>
                            <option value="KITCHEN">KITCHEN</option>
                        </select>
                    </div>

                    <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Create new group (max 10)</label>
                        <div className="flex gap-2">
                            <input
                                value={creatingName}
                                onChange={(e) => setCreatingName(e.target.value)}
                                placeholder="e.g. BEERS"
                                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                            />
                            <button
                                onClick={createGroup}
                                disabled={busy || !creatingName.trim()}
                                className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50"
                            >
                                Create
                            </button>
                        </div>
                    </div>

                    <div className="md:col-span-2 flex items-end justify-end gap-2">
                        <button
                            onClick={saveGroupItems}
                            disabled={!selectedGroupId || busy}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                        >
                            Save Items
                        </button>
                        <button
                            onClick={() => loadSummary()}
                            disabled={!selectedGroupId || busy}
                            className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50"
                        >
                            View Summary
                        </button>
                        <button
                            onClick={printSummary}
                            disabled={!summary || busy}
                            className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-900 disabled:opacity-50"
                        >
                            Print Chit
                        </button>
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto px-2 sm:px-4 md:px-8 py-3 md:py-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {summaryMode === 'GROUP' ? (
                        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
                                <div className="flex items-center justify-between">
                                    <h3 className="font-semibold text-gray-800">Items in Group</h3>
                                    <span className="text-xs text-gray-500">Selected: {selectedItemIds.size}</span>
                                </div>
                                <div className="mt-2">
                                    <input
                                        value={itemSearch}
                                        onChange={(e) => setItemSearch(e.target.value)}
                                        placeholder="Search items..."
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                                    />
                                </div>
                            </div>

                            <div className="max-h-[360px] overflow-y-auto">
                                {filteredItems.map((it) => {
                                    const checked = selectedItemIds.has(Number(it.id));
                                    return (
                                        <label key={`${String(it.name || '')}__${String(it.id ?? '')}`} className="flex items-center gap-3 px-4 py-2 border-b border-gray-100 hover:bg-gray-50 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={(e) => {
                                                    setSelectedItemIds((prev) => {
                                                        const next = new Set(prev);
                                                        const id = Number(it.id);
                                                        if (e.target.checked) next.add(id);
                                                        else next.delete(id);
                                                        return next;
                                                    });
                                                }}
                                            />
                                            <div className="flex-1">
                                                <div className="font-medium text-gray-900 text-sm">{it.name}</div>
                                                <div className="text-xs text-gray-500">{it.category || ''}</div>
                                            </div>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>
                    ) : null}

                    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                        <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
                            <h3 className="font-semibold text-gray-800">Summary</h3>
                            <p className="text-xs text-gray-500">{simpleView || summaryMode === 'GENERAL' ? 'Totals and items only' : 'Totals, by staff, and per-item breakdown'}</p>
                        </div>

                        {!summary ? (
                            <div className="p-6 text-sm text-gray-500">Click "View Summary" to load results.</div>
                        ) : (
                            <div className="p-4 space-y-4">
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="p-3 border border-gray-200 rounded-lg">
                                        <div className="text-xs font-semibold text-gray-500">Total Qty</div>
                                        <div className="text-lg font-bold text-gray-900">{Math.round(Number(summary.totals?.qty || 0))}</div>
                                    </div>
                                    <div className="p-3 border border-gray-200 rounded-lg">
                                        <div className="text-xs font-semibold text-gray-500">Total Amount</div>
                                        <div className="text-lg font-bold text-gray-900">{formatMoney(Number(summary.totals?.amount || 0))}</div>
                                    </div>
                                </div>

                                {summary.topPerformer && (
                                    <div className="bg-yellow-50 border border-yellow-100 rounded-lg p-3">
                                        <div className="text-xs text-yellow-700">Top Performer (Revenue)</div>
                                        <div className="text-sm font-bold text-yellow-900">CONGRATS {String(summary.topPerformer.waiter_name || '').toUpperCase()}</div>
                                        <div className="text-xs text-yellow-800">Tsh {Math.round(Number(summary.topPerformer.amount || 0)).toLocaleString()} (Qty {Math.round(Number(summary.topPerformer.qty || 0)).toLocaleString()})</div>
                                    </div>
                                )}

                                <div className="overflow-x-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
                                    <table className="min-w-[520px] w-full text-sm">
                                        <thead>
                                            <tr className="text-left text-xs uppercase tracking-wider text-gray-500 border-b">
                                                <th className="py-2 pr-2">Item</th>
                                                <th className="py-2 pr-2 text-right">Qty</th>
                                                <th className="py-2 pr-2 text-right">Revenue</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {(summary.items || []).map((it) => (
                                                <tr key={`${String(it.item_id ?? '')}__${String(it.item_name || '')}`} className="border-b last:border-b-0">
                                                    <td className="py-2 pr-2 font-medium text-gray-900">{it.item_name}</td>
                                                    <td className="py-2 pr-2 text-right">{Math.round(Number(it.qty || 0)).toLocaleString()}</td>
                                                    <td className="py-2 pr-2 text-right">Tsh {Math.round(Number(it.amount || 0)).toLocaleString()}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                {!simpleView && summaryMode === 'GROUP' ? (
                                    <div className="overflow-x-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
                                        <table className="min-w-[520px] w-full text-sm">
                                            <thead>
                                                <tr className="text-left text-xs uppercase tracking-wider text-gray-500 border-b">
                                                    <th className="py-2 pr-2">Staff</th>
                                                    <th className="py-2 pr-2 text-right">Qty</th>
                                                    <th className="py-2 pr-2 text-right">Revenue</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {(summary.byStaff || []).map((st) => (
                                                    <tr key={st.waiter_name} className="border-b last:border-b-0">
                                                        <td className="py-2 pr-2 font-medium text-gray-900">{st.waiter_name}</td>
                                                        <td className="py-2 pr-2 text-right">{Math.round(Number(st.qty || 0)).toLocaleString()}</td>
                                                        <td className="py-2 pr-2 text-right">Tsh {Math.round(Number(st.amount || 0)).toLocaleString()}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : null}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="px-3 sm:px-6 md:px-8 py-3 border-t border-gray-200 bg-gray-50 flex items-center justify-between">
                <div className="text-xs text-gray-500">Summary: {summaryTerminalFilter} | Print: {printTarget}</div>
                <div className="text-xs text-gray-500">{busy ? 'Working...' : ''}</div>
            </div>
        </Container>
    );
};

export default CustomStockSummaryModal;
