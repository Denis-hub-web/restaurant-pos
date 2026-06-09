import re

# Update RegularTerminal.tsx
with open('src/pages/terminals/RegularTerminal.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Replace component name and exports
content = content.replace('KitchenTerminal', 'RegularTerminal')
content = content.replace('Kitchen Terminal', 'Regular Terminal')
content = content.replace("'KITCHEN'", "'REGULAR'")
content = content.replace('/api/items', '/api/regular/items')
content = content.replace('/api/orders/add-item', '/api/regular/add-item')
content = content.replace('/api/orders/tables', '/api/regular/tables')
content = re.sub(r'TRIPLE NINE.*\n.*VIBE LOUNGE', 'REGULAR BAR\n                                <p className="text-xs font-bold tracking-widest text-center">TRIPLE NINE</p>', content)

with open('src/pages/terminals/RegularTerminal.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

# Update VIPTerminal.tsx
with open('src/pages/terminals/VIPTerminal.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

content = content.replace('KitchenTerminal', 'VIPTerminal')
content = content.replace('Kitchen Terminal', 'VIP Terminal')
content = content.replace("'KITCHEN'", "'VIP'")
content = content.replace('/api/items', '/api/vip/items')
content = content.replace('/api/orders/add-item', '/api/vip/add-item')
content = content.replace('/api/orders/tables', '/api/vip/tables')
content = re.sub(r'TRIPLE NINE.*\n.*VIBE LOUNGE', 'VIP LOUNGE\n                                <p className="text-xs font-bold tracking-widest text-center">TRIPLE NINE</p>', content)

with open('src/pages/terminals/VIPTerminal.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

print('Updated RegularTerminal.tsx and VIPTerminal.tsx successfully')
