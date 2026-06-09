import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CustomStockSummaryModal from '../../components/CustomStockSummaryModal';
import { API_ENDPOINTS } from '../../config/api';

interface MenuItem {
    id: number;
    name: string;
    category?: string;
}

const CashierCustomStockSummary: React.FC = () => {
    const navigate = useNavigate();
    const [menuItems, setMenuItems] = useState<MenuItem[]>([]);

    useEffect(() => {
        fetchMenuItems();
    }, []);

    const fetchMenuItems = async () => {
        try {
            const [regularRes, vipRes, kitchenRes] = await Promise.all([
                fetch(`${API_ENDPOINTS.regular}/items`),
                fetch(`${API_ENDPOINTS.vip}/items`),
                fetch(`${API_ENDPOINTS.items}?requires_kitchen=1&terminal_role=KITCHEN`)
            ]);

            const regularData = await regularRes.json();
            const vipData = await vipRes.json();
            const kitchenData = await kitchenRes.json();

            const regularItems: MenuItem[] = regularData?.success ? (regularData.items || []) : [];
            const vipItems: MenuItem[] = vipData?.success ? (vipData.items || []) : [];
            const kitchenItems: MenuItem[] = kitchenData?.success ? (kitchenData.items || []) : [];

            const merged = [...regularItems, ...vipItems, ...kitchenItems];
            const seen = new Set<string>();
            const unique: MenuItem[] = [];
            for (const it of merged) {
                const key = String(it?.name || '').trim().toLowerCase();
                if (!key) continue;
                if (seen.has(key)) continue;
                seen.add(key);
                unique.push(it);
            }
            unique.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
            setMenuItems(unique);
        } catch (error) {
            console.error('Failed to fetch menu items for custom stock summary:', error);
        }
    };

    const silentPrint = async (text: string, target: 'REGULAR' | 'VIP' | 'KITCHEN'): Promise<boolean> => {
        try {
            const resp = await fetch(API_ENDPOINTS.print, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ receipt: text, target })
            });
            if (!resp.ok) {
                const details = await resp.text();
                throw new Error(details || `Print failed (${resp.status})`);
            }
            return true;
        } catch (error) {
            console.error('Silent print failed:', error);
            alert('Printing failed. Please start the print-service on this terminal/server.');
            return false;
        }
    };

    return (
        <div className="max-w-7xl mx-auto">
            <CustomStockSummaryModal
                open={true}
                variant="page"
                onClose={() => navigate(-1)}
                items={menuItems}
                silentPrint={silentPrint}
            />
        </div>
    );
};

export default CashierCustomStockSummary;
