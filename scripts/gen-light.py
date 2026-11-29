"""Kör: python3 scripts/gen-light.py efter ändringar i styles.css.
Bygger ett ljust tema som överlägg på styles.css: varje regel med färger kopieras,
färgerna byts och selektorn får prefixet html[data-theme=light]."""
import re, sys, json

def rgb(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

PAL = {
  'D': dict(bg='#F7F7F8', card='#FFFFFF', surface='#FFFFFF', ink='#16171B', ink2='#3B3E46', muted='#6B6F78', faint='#9195A0',
            tint=(30, 32, 40), acc='#E8590C', acc2='#F0620F', acc3='#FF7A33', glow='rgba(255,110,40,0.13)',
            up='#13844F', down='#D1453B', warn='#B7791F'),
}

def build(src, P):
    t = P['tint']
    accr = rgb(P['acc'])
    dark_bg = {'#08090C', '#0B0D11', '#12141A', '#12151A', '#14161C', '#1C2027', '#171A20', '#0F1115', '#050506', '#2A2B30', '#20242C', '#252A33', '#12233A', '#1F3A5F', '#3A3F48', '#2A2F38'}
    hexmap = {
        '#FF7A33': P['acc'], '#FF5A00': P['acc2'], '#FF9A5C': P['acc'], '#FF8A3D': P['acc3'], '#FFB27A': P['acc3'],
        '#E8EAED': P['ink'], '#F4F4F2': P['ink'], '#C9CDD4': P['ink2'], '#C4C8CF': P['ink2'], '#A9ABB1': P['muted'], '#8D9097': P['muted'],
        '#8B919B': P['muted'], '#9AA0AA': P['muted'], '#6E7580': P['faint'], '#5F6570': P['faint'], '#6B6F76': P['faint'], '#5B626D': P['faint'],
        '#4CC38A': P['up'], '#9BE3B8': P['up'], '#1E7A45': P['up'], '#F07167': P['down'], '#FFB4AC': P['down'],
        '#F2C14E': P['warn'], '#E7B547': P['warn'], '#C58A00': P['warn'],
        '#08090C': P['bg'], '#0F1115': P['bg'], '#050506': P['bg'], '#0B0D11': P['card'], '#12141A': P['card'], '#12151A': P['card'],
        '#14161C': P['surface'], '#171A20': P['card'], '#1C2027': P['surface'], '#2A2B30': P['surface'], '#20242C': P['surface'], '#252A33': P['surface'],
        '#12233A': P['surface'], '#16263D': P['surface'], '#1F3A5F': P['surface'], '#3A3F48': 'rgba(%d,%d,%d,0.18)' % t, '#2A2F38': 'rgba(%d,%d,%d,0.14)' % t,
    }
    def col(m):
        s = m.group(0)
        if s.startswith('#'):
            k = s.upper()
            if len(k) == 4: k = '#' + ''.join(c * 2 for c in k[1:])
            if k in ('#F4F4F2', '#E8EAED', '#C9CDD4') and CUR['prop'].startswith('background'): return s
            if k == '#FFFFFF' and CUR['prop'] == 'color' and not CUR['keep']: return P['ink']
            if k in hexmap: return hexmap[k]
            rr, gg, bb = rgb(k)
            if max(rr, gg, bb) < 48 and CUR['prop'].startswith('background'): return P['card']  # andra mörka ytor
            return s
        nums = [x.strip() for x in s[s.index('(') + 1:-1].split(',')]
        r, g, b = (int(float(x)) for x in nums[:3]); a = float(nums[3]) if len(nums) > 3 else 1
        if (r, g, b) == (255, 255, 255):
            if a >= .5: return s if CUR['keep'] else 'rgba(%d,%d,%d,%.2f)' % (*rgb(P['ink']), a)
            return 'rgba(%d,%d,%d,%.3f)' % (*t, min(a * 1.35, .5))
        if (r, g, b) == (0, 0, 0): return 'rgba(%d,%d,%d,%.3f)' % (*t, a * .22)
        if (r, g, b) in ((255, 122, 51), (255, 90, 0), (255, 110, 40)): return 'rgba(%d,%d,%d,%s)' % (*accr, nums[3] if len(nums) > 3 else 1)
        if (r, g, b) == (76, 195, 138): return 'rgba(%d,%d,%d,%s)' % (*rgb(P['up']), nums[3])
        if (r, g, b) == (240, 113, 103): return 'rgba(%d,%d,%d,%s)' % (*rgb(P['down']), nums[3])
        if (r, g, b) in ((242, 193, 78), (231, 181, 71)): return 'rgba(%d,%d,%d,%s)' % (*rgb(P['warn']), nums[3])
        if r < 40 and g < 45 and b < 55: return 'rgba(255,255,255,%s)' % (nums[3] if len(nums) > 3 else 1)  # mörka glasytor
        return s
    CUR = {'prop': '', 'keep': False}
    KEEP = ('.p-hc', '.ut-box', '.nt-n', '.lp-', '.btn', 'landing', 'badge')
    CRE = re.compile(r'#[0-9A-Fa-f]{6}\b|#[0-9A-Fa-f]{3}\b|rgba?\([^)]*\)')
    out = []
    def walk(css, wrap):
        i = 0
        while i < len(css):
            j = css.find('{', i)
            if j < 0: break
            head = css[i:j].strip()
            if head.startswith('@media') or head.startswith('@supports'):
                depth, k = 1, j + 1
                while depth: depth += {'{': 1, '}': -1}.get(css[k], 0); k += 1
                inner = []
                walk(css[j + 1:k - 1], inner)
                if inner: out.append(head + '{' + ''.join(inner) + '}') if wrap is None else wrap.append(head + '{' + ''.join(inner) + '}')
                i = k; continue
            k = css.find('}', j)
            body = css[j + 1:k]; i = k + 1
            if head.startswith('@') or not head: continue
            decls = []
            for d in body.split(';'):
                if ':' not in d: continue
                p, v = d.split(':', 1)
                p = p.strip()
                CUR['prop'] = p; CUR['keep'] = any(x in head for x in KEEP)
                if p.startswith('--') or CRE.search(v) or 'color-scheme' in p:
                    nv = CRE.sub(col, v)
                    if p == 'color-scheme': nv = ' light'
                    if nv != v or p.startswith('--') or p == 'color-scheme': decls.append(p + ':' + nv)
            if not decls: continue
            sels = []
            for s in head.split(','):
                s = s.strip()
                if s.startswith(':root'): sels.append('html[data-theme=light]' + s[5:])
                elif s.startswith('html'): sels.append('html[data-theme=light]' + s[4:])
                else: sels.append('html[data-theme=light] ' + s)
            rule = ','.join(sels) + '{' + ';'.join(decls) + '}'
            (out if wrap is None else wrap).append(rule)
    src = re.sub(r'/\*.*?\*/', '', src, flags=re.S)
    walk(src, None)
    extra = f'''
html[data-theme=light]{{--ink:{P['ink']};--ink-2:{P['ink2']};--muted:{P['muted']};--faint:{P['faint']};--bg:{P['bg']};--card:{P['card']};--card-solid:{P['card']};--surface:{P['surface']};
 --wt:{t[0]},{t[1]},{t[2]};--line:rgba({t[0]},{t[1]},{t[2]},0.12);--line-soft:rgba({t[0]},{t[1]},{t[2]},0.08);--chip:rgba({t[0]},{t[1]},{t[2]},0.05);--on-ink:#FFFFFF;
 --up:{P['up']};--down:{P['down']};--warn:{P['warn']};--acc:{P['acc']};--acc-2:{P['acc2']};
 --glass:{P['card']};--glass-shadow:0 1px 2px rgba({t[0]},{t[1]},{t[2]},0.06),0 6px 20px rgba({t[0]},{t[1]},{t[2]},0.06);color-scheme:light}}
html[data-theme=light] body:not(.landing){{background:{P['bg']} !important}}
html[data-theme=light] body:not(.landing)::before{{background:radial-gradient(900px 560px at 72% -160px,{P['glow']},transparent 70%) !important}}
'''
    extra += f"html[data-theme=light] .b2-logo{{box-shadow:0 0 0 1px rgba({t[0]},{t[1]},{t[2]},0.12)}}\n"
    if P.get('navy'):
        N = P['navy']; L = 'html[data-theme=light] '
        extra += f'''
{L}.nav{{background:{N} !important;border-color:transparent !important}}
{L}.nav .brand-word,{L}.nav .brand-name{{color:#fff !important}}
{L}.nav-link{{color:rgba(255,255,255,.74) !important}}
{L}.nav-link:hover{{background:rgba(255,255,255,.08) !important;color:#fff !important}}
{L}.nav-link[aria-current="page"]{{background:rgba(255,255,255,.14) !important;color:#fff !important;box-shadow:inset 2px 0 0 #8DB8FF !important}}
{L}.nav-label{{color:rgba(255,255,255,.5) !important}}{L}.nav-label::before{{background:#8DB8FF !important}}
{L}.nav button,{L}.nav .small,{L}.nav .muted{{color:rgba(255,255,255,.7) !important}}
@media (max-width:760px){{{L}body:not(.landing):not(.locked) .m-top{{background:{N} !important;color:#fff;border-color:transparent !important}}
{L}.m-top .m-brand,{L}.m-top .m-brand *,{L}.m-top b,{L}.m-top .m-ib{{color:#fff !important}}
{L}.m-top .m-ib{{background:rgba(255,255,255,.12) !important}}{L}.m-top .m-login{{background:#fff !important;color:{N} !important}}}}
'''
    return '\n'.join(out) + extra

if __name__ == '__main__':
    import os
    P_CSS = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'styles.css')
    css = open(P_CSS).read()
    M1, M2 = '/* === LJUST TEMA (genererat av scripts/gen-light.py, ändra inte för hand) === */', '/* === SLUT LJUST TEMA === */'
    if M1 in css: css = css[:css.index(M1)].rstrip() + '\n' + css[css.index(M2) + len(M2):].lstrip('\n')
    light = build(css, PAL['D'])
    open(P_CSS, 'w').write(css.rstrip() + '\n\n' + M1 + '\n' + light + '\n' + M2 + '\n')
    print('ljust tema:', len(light), 'tecken')
