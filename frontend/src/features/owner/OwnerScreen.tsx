// Owner dashboard. The owner gets every admin right except changing preparation status.
// There is no owner sign-in yet, so this must not be given real data.

import { useSearchParams } from 'react-router';
import { ScreenLayout } from '../../design-system';
import { getSettings } from '../../lib/api/owner';
import { Loaded, useOwnerData } from './common';
import { MenuTab } from './MenuTab';
import { MoneyTab } from './MoneyTab';
import { OrdersTab } from './OrdersTab';
import styles from './Owner.module.css';
import { SettingsTab } from './SettingsTab';
import { TablesTab } from './TablesTab';

const tabs = ['Orders', 'Menu', 'Tables', 'Money', 'Settings'] as const;
/** The API gives no currency to the owner yet; the restaurants so far work in rupees. */
const CURRENCY = 'INR';

export function OwnerScreen() {
  const [params, setParams] = useSearchParams();
  const tab = tabs.find((name) => name === params.get('tab')) ?? 'Orders';
  const settings = useOwnerData('settings', getSettings);

  return (
    <ScreenLayout title="Owner dashboard" width="narrow">
      <Loaded query={settings}>
        {(restaurant) => (
          <>
            <nav className={styles.tabs} aria-label="Dashboard">
              {tabs.map((name) => (
                <button
                  key={name}
                  type="button"
                  className={styles.tab}
                  aria-current={name === tab ? 'page' : undefined}
                  onClick={() => setParams({ tab: name }, { replace: true })}
                >
                  {name}
                </button>
              ))}
            </nav>
            {tab === 'Orders' && <OrdersTab currency={CURRENCY} />}
            {tab === 'Menu' && <MenuTab currency={CURRENCY} />}
            {tab === 'Tables' && <TablesTab restaurant={restaurant.name} />}
            {tab === 'Money' && <MoneyTab currency={CURRENCY} />}
            {tab === 'Settings' && <SettingsTab settings={restaurant} />}
          </>
        )}
      </Loaded>
    </ScreenLayout>
  );
}
