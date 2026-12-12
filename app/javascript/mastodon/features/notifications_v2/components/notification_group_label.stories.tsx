import type { ReactNode } from 'react';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import { NotificationGroupLabel } from './notification_group_label';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const DAY = 24 * 60 * MINUTE;

const now = Date.now();
const timestamps = {
  short: new Date(now - SECOND).toISOString(),
  medium: new Date(now - 10 * MINUTE).toISOString(),
  long: new Date(now - 400 * DAY).toISOString(),
};

const longMessage = (
  <>
    <bdi>{'ふじか'.repeat(20)}</bdi>
    さんがあなたの投稿をなでなでしました
  </>
);

const NotificationLabelFixtures: React.FC = () => (
  <div
    style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-start',
      gap: 16,
    }}
  >
    <LabelFixture
      id='short-time'
      width={360}
      timestamp={timestamps.short}
      label={longMessage}
    />
    <LabelFixture
      id='medium-time'
      width={360}
      timestamp={timestamps.medium}
      label={longMessage}
    />
    <LabelFixture
      id='long-time'
      width={360}
      timestamp={timestamps.long}
      label={longMessage}
    />
    <LabelFixture
      id='narrow'
      width={349}
      timestamp={timestamps.medium}
      label={longMessage}
    />
    <LabelFixture
      id='boundary'
      width={350}
      timestamp={timestamps.medium}
      label={longMessage}
    />
    <LabelFixture
      id='admin-report'
      width={420}
      timestamp={timestamps.medium}
      withSeparator={false}
      label='ふじかさんが投稿を通報しました'
    />
    <div dir='rtl'>
      <LabelFixture
        id='rtl'
        width={420}
        timestamp={timestamps.medium}
        label={longMessage}
      />
    </div>
    <LabelFixture
      id='keyboard'
      width={360}
      timestamp={timestamps.short}
      label={
        <>
          <bdi>{'ふじか'.repeat(20)}</bdi>
          さんと<a href='/favourites'>ほか2人</a>
          がなでなでしました
        </>
      }
      before={<button type='button'>前へ</button>}
    />
  </div>
);

const LabelFixture: React.FC<{
  id: string;
  width: number;
  timestamp: string;
  label: ReactNode;
  withSeparator?: boolean;
  before?: ReactNode;
}> = ({ id, width, timestamp, label, withSeparator = true, before }) => (
  <div data-testid={id}>
    {before}
    <div className='notification-group__main' style={{ width }}>
      <div className='notification-group__main__header'>
        <NotificationGroupLabel
          label={label}
          timestamp={timestamp}
          withSeparator={withSeparator}
        />
      </div>
    </div>
  </div>
);

function fixture(root: HTMLElement, id: string) {
  const element = root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!element) {
    throw new Error(`${id} is missing`);
  }
  return element;
}

function labelOf(root: HTMLElement) {
  const label = root.querySelector<HTMLElement>(
    '.notification-group__main__header__label',
  );
  if (!label) {
    throw new Error('notification label is missing');
  }
  return label;
}

function textOf(label: HTMLElement) {
  const text = label.querySelector<HTMLElement>(
    '.notification-group__main__header__label-text',
  );
  if (!text) {
    throw new Error('notification text is missing');
  }
  return text;
}

function timeOf(label: HTMLElement) {
  const time = label.querySelector('time');
  if (!time) {
    throw new Error('timestamp is missing');
  }
  return time;
}

function mainWidth(root: HTMLElement) {
  const main = root.querySelector<HTMLElement>('.notification-group__main');
  if (!main) {
    throw new Error('notification container is missing');
  }
  return main.clientWidth;
}

async function expectSameLine(label: HTMLElement, truncated = true) {
  const timeRect = timeOf(label).getBoundingClientRect();
  const labelRect = label.getBoundingClientRect();

  await expect(labelRect.height).toBeLessThanOrEqual(30);
  await expect(Math.abs(timeRect.top - labelRect.top)).toBeLessThanOrEqual(4);
  await expect(timeRect.left).toBeGreaterThanOrEqual(labelRect.left - 1);
  await expect(timeRect.right).toBeLessThanOrEqual(labelRect.right + 1);

  if (truncated) {
    const text = textOf(label);
    await expect(text.scrollWidth).toBeGreaterThan(text.clientWidth);
  }
}

const meta = {
  title: 'Components/NotificationGroupLabel',
  component: NotificationLabelFixtures,
  globals: {
    locale: 'ja',
  },
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['test'],
} satisfies Meta<typeof NotificationLabelFixtures>;

export default meta;

type Story = StoryObj<typeof meta>;

export const StableSingleLine: Story = {
  async play({ canvasElement }) {
    await expect(window.innerWidth).toBeGreaterThan(760);

    const shortFixture = fixture(canvasElement, 'short-time');
    const mediumFixture = fixture(canvasElement, 'medium-time');
    const longFixture = fixture(canvasElement, 'long-time');
    await within(shortFixture).findByText('今');
    await within(mediumFixture).findByText('10分前');
    const longTimestamp = timeOf(labelOf(longFixture)).textContent;
    await expect(longTimestamp.length).toBeGreaterThan('10分前'.length);

    const shortLabel = labelOf(shortFixture);
    const mediumLabel = labelOf(mediumFixture);
    const longLabel = labelOf(longFixture);
    for (const label of [shortLabel, mediumLabel, longLabel]) {
      await expectSameLine(label);
    }
    const shortHeight = shortLabel.getBoundingClientRect().height;
    await expect(
      Math.abs(mediumLabel.getBoundingClientRect().height - shortHeight),
    ).toBeLessThanOrEqual(1);
    await expect(
      Math.abs(longLabel.getBoundingClientRect().height - shortHeight),
    ).toBeLessThanOrEqual(1);

    const narrowFixture = fixture(canvasElement, 'narrow');
    await expect(mainWidth(narrowFixture)).toBe(349);
    await expect(
      within(narrowFixture).queryByRole('time'),
    ).not.toBeInTheDocument();
    await expect(
      labelOf(narrowFixture).getBoundingClientRect().height,
    ).toBeGreaterThan(30);

    const boundaryFixture = fixture(canvasElement, 'boundary');
    await expect(mainWidth(boundaryFixture)).toBe(350);
    await expectSameLine(labelOf(boundaryFixture));

    const adminFixture = fixture(canvasElement, 'admin-report');
    await expect(
      adminFixture.querySelector(
        '.notification-group__main__header__label-separator',
      ),
    ).not.toBeInTheDocument();
    await expectSameLine(labelOf(adminFixture), false);

    const rtlLabel = labelOf(fixture(canvasElement, 'rtl'));
    const rtlTimeRect = timeOf(rtlLabel).getBoundingClientRect();
    const rtlTextRect = textOf(rtlLabel).getBoundingClientRect();
    await expect(rtlTimeRect.right).toBeLessThanOrEqual(rtlTextRect.left);
    await expectSameLine(rtlLabel);

    const keyboardFixture = fixture(canvasElement, 'keyboard');
    within(keyboardFixture).getByRole('button', { name: '前へ' }).focus();
    await userEvent.tab();
    await expect(
      within(keyboardFixture).getByRole('link', { name: 'ほか2人' }),
    ).toHaveFocus();
  },
};
