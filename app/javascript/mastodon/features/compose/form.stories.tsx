import type { Meta, StoryObj } from '@storybook/react-vite';

import { accountFactoryImmutable } from '@/testing/factories';

import { ComposeForm } from './form';

const meta = {
  title: 'Redesign/Compose',
  component: ComposeForm,
  render() {
    return (
      <div style={{ width: 'max(40vw, 400px)' }}>
        <ComposeForm />
      </div>
    );
  },
  parameters: {
    redesign: true,
    state: {
      compose: {
        language: 'en',
      },
      media_attachments: {
        accept_content_types: [
          'image/jpeg',
          'image/png',
          'image/gif',
          'image/webp',
          'video/mp4',
          'video/quicktime',
          'video/ogg',
          'audio/wave',
          'audio/ogg',
          'audio/mp3',
        ],
      },
    },
  },
} satisfies Meta<typeof ComposeForm>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Post: Story = {};

const emojis = {
  custom: {
    custom: {
      url: '/custom-emoji/logo.svg',
      static_url: '/custom-emoji/logo.svg',
    },
    sob: {
      url: '/emoji/1f62d.svg',
      static_url: '/emoji/1f62d.svg',
    },
  },
  customLoaded: true,
};

export const CustomEmoji: Story = {
  parameters: {
    state: {
      compose: {
        text: 'Hello :custom::sob: 😭\nきりたん丼:custom:です :unknown: 12:34:56',
      },
      emojis,
    },
  },
};

export const ProfileEmoji: Story = {
  parameters: {
    state: {
      compose: {
        text: 'Hello :@admin::custom: 😭\nきりたん丼:@Remote.User@example.com:です 1:@admin:',
      },
      emojis,
      accounts: {
        '1': accountFactoryImmutable({
          id: '1',
          acct: 'admin',
          avatar: '/custom-emoji/logo.svg',
          avatar_static: '/custom-emoji/logo.svg',
        }),
        '2': accountFactoryImmutable({
          id: '2',
          acct: 'remote.user@example.com',
          avatar: '/emoji/1f62d.svg',
          avatar_static: '/emoji/1f62d.svg',
        }),
      },
      accounts_map: {
        admin: '1',
        'remote.user@example.com': '2',
      },
    },
  },
};

export const PostPending: Story = {
  parameters: {
    state: {
      compose: {
        pending_media_attachments: 2,
      },
    },
  },
};

export const Reply: Story = {
  parameters: {
    state: {
      compose: {
        in_reply_to: '1',
      },
    },
  },
};

export const Message: Story = {
  parameters: {
    state: {
      compose: {
        privacy: 'direct',
      },
    },
  },
};
