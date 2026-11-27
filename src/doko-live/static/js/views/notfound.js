import { h } from '../util.js';
import { t } from '../i18n.js';
import { doko } from '../mascot.js';

export async function render(ctx) {
  ctx.heading(t('notFound'));
  ctx.root.append(h('div', { class: 'hero' }, doko('oops', 'mascot mascot-hero'),
    h('p', {}, h('a', { href: '#/' }, t('notFoundHelp')))));
}
