import re
import os

def fix_terminal_file(filepath):
    if not os.path.exists(filepath):
        print(f"File {filepath} not found")
        return
    
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    # 1. Update MenuItem interface
    # Current:
    # interface MenuItem {
    #     id: number;
    #     name: string;
    #     category: string;
    #     sell_price_regular: number;
    #     sell_price_vip: number;
    #     is_available: number;
    # }
    
    interface_pattern = r'interface MenuItem \{([\s\S]*?)\}'
    def interface_repl(match):
        inner = match.group(1)
        # Remove sell_price_regular and sell_price_vip
        inner = re.sub(r'sell_price_regular: number;', '', inner)
        inner = re.sub(r'sell_price_vip: number;', '', inner)
        # Add sell_price: number; if not present
        if 'sell_price: number;' not in inner:
            inner = "    sell_price: number;\n" + inner
        return f'interface MenuItem {{{inner}}}'

    content = re.sub(interface_pattern, interface_repl, content)

    # 2. Replace all property accesses
    # From item.sell_price_regular or item.sell_price_vip to item.sell_price
    content = content.replace('.sell_price_regular', '.sell_price')
    content = content.replace('.sell_price_vip', '.sell_price')
    
    # Also check for key accesses in objects/payloads
    content = content.replace('price: item.sell_price_regular', 'price: item.sell_price')
    content = content.replace('price: item.sell_price_vip', 'price: item.sell_price')

    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content)
    print(f"Fixed price fields in {filepath}")

files_to_fix = [
    'src/pages/terminals/KitchenTerminal.tsx',
    'src/pages/terminals/RegularTerminal.tsx',
    'src/pages/terminals/VIPTerminal.tsx'
]

for f in files_to_fix:
    fix_terminal_file(f)
