import type { DemoDataItem } from '@mediconnect/shared-types';

export function createDemoDataItem<T>(
  data: T,
  label = 'Demonstration Data'
): DemoDataItem<T> {
  return {
    data,
    isDemo: true,
    source: 'demo',
    label,
  };
}
