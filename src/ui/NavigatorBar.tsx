import HomeIcon from '@expo/material-symbols/home.xml';
import SearchIcon from '@expo/material-symbols/search.xml';
import SettingsIcon from '@expo/material-symbols/settings.xml';
import {
  Icon,
  NavigationBar,
  NavigationBarItem,
  Text,
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { router, usePathname, type Href } from 'expo-router';

const tabs: { path: string; label: string; icon: any }[] = [
  { path: '/', label: 'Strona główna', icon: HomeIcon },
  { path: '/search', label: 'Szukaj', icon: SearchIcon },
  { path: '/settings', label: 'Ustawienia', icon: SettingsIcon },
];

export default function NavigatorBar() {
  const pathname = usePathname();

  return (
    <NavigationBar modifiers={[fillMaxWidth()]}>
      {tabs.map((tab) => (
        <NavigationBarItem
          key={tab.path}
          selected={pathname === tab.path}
          onClick={() => {
            if (pathname !== tab.path) {
              router.replace(tab.path as Href);
            }
          }}
        >
          <NavigationBarItem.Icon>
            <Icon source={tab.icon} />
          </NavigationBarItem.Icon>

          <NavigationBarItem.Label>
            <Text>{tab.label}</Text>
          </NavigationBarItem.Label>
        </NavigationBarItem>
      ))}
    </NavigationBar>
  );
}