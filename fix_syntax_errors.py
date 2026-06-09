import re
import os

def fix_file(filepath):
    if not os.path.exists(filepath):
        print(f"File {filepath} not found")
        return
    
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    # Pattern: <h1 ...>TERMINAL NAME\s+<p ...>TRIPLE NINE</p></p>
    # Note: Using dotsall=False because the malformed part spans multiple lines
    pattern = r'(<h1 className="text-xl font-black tracking-tighter text-center leading-none">)(REGULAR BAR|VIP LOUNGE)\s+(<p className="text-xs font-bold tracking-widest text-center">TRIPLE NINE</p>)</p>'
    
    def replacement(match):
        h1_start = match.group(1)
        name = match.group(2)
        p_tag = match.group(3)
        # Fix: Close h1 after name, then put p tag on new line with proper indentation (approx 32 spaces based on view_file)
        return f'{h1_start}{name}</h1>\n                                {p_tag}'

    new_content = re.sub(pattern, replacement, content)
    
    if new_content != content:
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print(f"Fixed {filepath}")
    else:
        print(f"No changes needed for {filepath} - pattern not found")

fix_file('src/pages/terminals/RegularTerminal.tsx')
fix_file('src/pages/terminals/VIPTerminal.tsx')
