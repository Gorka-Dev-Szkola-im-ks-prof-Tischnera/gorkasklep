 
import HomeIcon from '@expo/material-symbols/home.xml';
import SearchIcon from '@expo/material-symbols/search.xml';
import SettingsIcon from '@expo/material-symbols/settings.xml';
import {
  Icon,
  NavigationBar,
  NavigationBarItem,
  Text,
} from '@expo/ui/jetpack-compose';
import { router, usePathname } from 'expo-router';

export default function NavigatorBar() {
  const pathname = usePathname();

  return (
    <NavigationBar>
      <NavigationBarItem
        selected={pathname === '/'}
        onClick={() => router.push('/')}
      >
        <NavigationBarItem.Icon>
          <Icon source={HomeIcon} />
        </NavigationBarItem.Icon>

        <NavigationBarItem.Label>
          <Text>Strona główna</Text>
        </NavigationBarItem.Label>
      </NavigationBarItem>
        <NavigationBarItem
        selected={pathname === '/search'}
        onClick={() => router.push('/search')}
      >
        <NavigationBarItem.Icon>
          <Icon source={SearchIcon} />
        </NavigationBarItem.Icon>

        <NavigationBarItem.Label>
          <Text>Szukaj</Text>
        </NavigationBarItem.Label>
      </NavigationBarItem>
      <NavigationBarItem
        selected={pathname === '/settings'}
        onClick={() => router.push('/settings')}
      >
        <NavigationBarItem.Icon>
          <Icon source={SettingsIcon} />
        </NavigationBarItem.Icon>

        <NavigationBarItem.Label>
          <Text>Ustawienia</Text>
        </NavigationBarItem.Label>
      </NavigationBarItem>
    </NavigationBar>
  );
}