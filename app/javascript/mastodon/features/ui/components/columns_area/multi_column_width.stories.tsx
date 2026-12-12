import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import columnClasses from '@/mastodon/components/column/styles.module.scss';
import sensorClasses from '@/mastodon/hooks/useScrollSensor/styles.module.scss';

import classes from './styles_multi_column.module.scss';

const MAX_COLUMN_WIDTH = 640;

type Expectation = 'fill' | 'capped' | 'scroll';

interface WidthCase {
  id: string;
  columns: number;
  collapsed: boolean;
  width: number;
  expectation: Expectation;
  rtl?: boolean;
}

const cases: WidthCase[] = [
  {
    id: 'three-collapsed',
    columns: 3,
    collapsed: true,
    width: 1800,
    expectation: 'fill',
  },
  {
    id: 'three-expanded',
    columns: 3,
    collapsed: false,
    width: 1800,
    expectation: 'fill',
  },
  {
    id: 'four-collapsed',
    columns: 4,
    collapsed: true,
    width: 2100,
    expectation: 'fill',
  },
  {
    id: 'four-expanded',
    columns: 4,
    collapsed: false,
    width: 2100,
    expectation: 'fill',
  },
  {
    id: 'three-ultrawide',
    columns: 3,
    collapsed: true,
    width: 2800,
    expectation: 'capped',
  },
  {
    id: 'three-narrow',
    columns: 3,
    collapsed: true,
    width: 1000,
    expectation: 'scroll',
  },
  {
    id: 'six-columns',
    columns: 6,
    collapsed: true,
    width: 1800,
    expectation: 'scroll',
  },
  {
    id: 'three-rtl',
    columns: 3,
    collapsed: false,
    width: 1800,
    expectation: 'fill',
    rtl: true,
  },
];

const MultiColumnWidthFixture: React.FC = () => (
  <div
    style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-start',
      gap: 16,
    }}
  >
    {cases.map((widthCase) => (
      <div key={widthCase.id}>
        <p style={{ margin: 0 }}>{widthCase.id}</p>
        <div
          data-testid={widthCase.id}
          className='layout-multiple-columns'
          dir={widthCase.rtl ? 'rtl' : 'ltr'}
          style={{ width: widthCase.width, height: 320, flexShrink: 0 }}
        >
          <div
            className={classes.root}
            data-collapsed={widthCase.collapsed ? true : undefined}
            style={{ height: '100%' }}
          >
            <main className={classes.main}>
              <div className={sensorClasses.sensor} data-placement='top' />
              {Array.from({ length: widthCase.columns }, (_, index) => (
                <div
                  key={index}
                  className={columnClasses.root}
                  data-column-root
                />
              ))}
            </main>
          </div>
        </div>
      </div>
    ))}
  </div>
);

function inlineEndGap(main: HTMLElement, last: HTMLElement) {
  const mainRect = main.getBoundingClientRect();
  const lastRect = last.getBoundingClientRect();
  const paddingEnd = Number.parseFloat(getComputedStyle(main).paddingInlineEnd);
  const isRtl = getComputedStyle(main).direction === 'rtl';

  return isRtl
    ? lastRect.left - mainRect.left - paddingEnd
    : mainRect.right - lastRect.right - paddingEnd;
}

async function expectLayout(main: HTMLElement, expectation: Expectation) {
  const columns = [
    ...main.querySelectorAll<HTMLElement>(':scope > [data-column-root]'),
  ];
  const widths = columns.map((column) => column.getBoundingClientRect().width);
  const minWidth = Math.min(...widths);
  const maxWidth = Math.max(...widths);
  const lastColumn = columns.at(-1);
  if (!lastColumn) {
    throw new Error('column container has no columns');
  }

  await expect(maxWidth - minWidth).toBeLessThanOrEqual(1);

  if (expectation === 'fill') {
    await expect(Math.abs(inlineEndGap(main, lastColumn))).toBeLessThanOrEqual(
      2,
    );
    await expect(maxWidth).toBeLessThan(MAX_COLUMN_WIDTH);
    await expect(main.scrollWidth).toBeLessThanOrEqual(main.clientWidth + 1);
    return;
  }

  if (expectation === 'capped') {
    await expect(minWidth).toBeGreaterThanOrEqual(MAX_COLUMN_WIDTH - 1);
    await expect(maxWidth).toBeLessThanOrEqual(MAX_COLUMN_WIDTH + 0.5);
    await expect(inlineEndGap(main, lastColumn)).toBeGreaterThan(8);
    return;
  }

  await expect(main.scrollWidth).toBeGreaterThan(main.clientWidth + 8);
  await expect(minWidth).toBeGreaterThanOrEqual(359);
  await expect(maxWidth).toBeLessThanOrEqual(400.5);
}

const meta = {
  title: 'Components/ColumnsArea/MultiColumnWidth',
  component: MultiColumnWidthFixture,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['test'],
} satisfies Meta<typeof MultiColumnWidthFixture>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WidthDistribution: Story = {
  async play({ canvas }) {
    await expect(window.innerWidth).toBeGreaterThan(760);

    for (const widthCase of cases) {
      const harness = await canvas.findByTestId(widthCase.id);
      await expect(harness.clientWidth).toBe(widthCase.width);

      const main = harness.querySelector('main');
      if (!main) {
        throw new Error(`${widthCase.id} is missing its column container`);
      }

      await expectLayout(main, widthCase.expectation);
    }

    const collapsed = canvas
      .getByTestId('three-collapsed')
      .querySelector('main');
    const expanded = canvas.getByTestId('three-expanded').querySelector('main');
    if (!collapsed || !expanded) {
      throw new Error('toolbar comparison is missing a column container');
    }

    await expect(collapsed.clientWidth - expanded.clientWidth).toBe(224);
  },
};
