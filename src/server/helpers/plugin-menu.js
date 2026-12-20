import {abeExtend, User} from '../../cli/index.js'

/**
 * Handlebars helper: the plugins' menu sections a role may see, for
 * main-menu.html. An entry shows only when the role may open its page, and
 * is marked current when the page shown is it or below it.
 *
 *   {{#each (pluginMenu @root.user.role.workflow @root.currentPath)}}
 */
export function pluginMenu(role, currentPath) {
  const current = typeof currentPath === 'string' ? currentPath : ''
  return abeExtend.plugins.instance
    .getMenu()
    .map((section) => ({
      title: section.title,
      items: section.items
        .filter((item) => User.utils.isUserAllowedOnRoute(role, item.href))
        .map((item) => ({
          label: item.label,
          href: item.href,
          iconName: item.icon,
          current: current === item.href || current.startsWith(`${item.href}/`),
        })),
    }))
    .filter((section) => section.items.length > 0)
}
