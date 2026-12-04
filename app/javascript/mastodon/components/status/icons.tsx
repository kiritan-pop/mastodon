import {
  ArrowsClockwiseIcon,
  BookmarkSimpleIcon,
  ChatCircleIcon,
  QuotesIcon,
} from '@phosphor-icons/react';

import KiriPawFillIcon from '@/material-icons/400-24px/kiri-paw-fill.svg?react';
import KiriPawIcon from '@/material-icons/400-24px/kiri-paw.svg?react';
import BoostActiveIcon from '@/svg-icons/boost_active.svg?react';

import { iconWeight } from '../icon';

export const StatusReplyIcon = ChatCircleIcon;
export const StatusReplyAllIcon = StatusReplyIcon;
export const StatusQuoteIcon = QuotesIcon;
export const StatusBoostIcon = ArrowsClockwiseIcon;
export const StatusBoostActiveIcon = BoostActiveIcon;
export const StatusLikeIcon = KiriPawIcon;
export const StatusLikeActiveIcon = KiriPawFillIcon;
export const StatusBookmarkIcon = BookmarkSimpleIcon;
export const StatusBookmarkActiveIcon = iconWeight(BookmarkSimpleIcon, 'fill');
