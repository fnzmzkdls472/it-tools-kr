<script setup lang="ts">
import emojiUnicodeData from 'unicode-emoji-json';
import emojiKeywords from 'emojilib';
import _ from 'lodash';
import type { EmojiInfo } from './emoji.types';
import names from './names.txt?raw';
import { useFuzzySearch } from '@/composable/fuzzySearch';
import useDebouncedRef from '@/composable/debouncedref';

const escapeUnicode = ({ emoji }: { emoji: string }) => emoji.split('').map(unit => `\\u${unit.charCodeAt(0).toString(16).padStart(4, '0')}`).join('');
const getEmojiCodePoints = ({ emoji }: { emoji: string }) => emoji.codePointAt(0) ? `0x${emoji.codePointAt(0)?.toString(16)}` : undefined;

// 한국어 이름과 찾을 낱말 (유니코드 협회의 CLDR 자료, scripts/emoji-names.mjs 로 만든다)
const korean = new Map(names.split('\n').map(line => line.split('\t')).map(([emoji, name, words]) => [emoji, { name, words }]));

const groups: Record<string, string> = {
  'Smileys & Emotion': '표정과 감정',
  'People & Body': '사람과 몸',
  'Animals & Nature': '동물과 자연',
  'Food & Drink': '음식',
  'Travel & Places': '여행과 장소',
  'Activities': '활동',
  'Objects': '물건',
  'Symbols': '기호',
  'Flags': '깃발',
};

const emojis = _.map(emojiUnicodeData, (emojiInfo, emoji) => ({
  ...emojiInfo,
  emoji,
  group: groups[emojiInfo.group] ?? emojiInfo.group,
  title: korean.get(emoji)?.name ?? emojiInfo.name,
  words: korean.get(emoji)?.words ?? '',
  keywords: emojiKeywords[emoji as keyof typeof emojiKeywords],
  codePoints: getEmojiCodePoints({ emoji }),
  unicode: escapeUnicode({ emoji }),
}));

const emojisGroups: { emojiInfos: EmojiInfo[]; group: string }[] = _
  .chain(emojis)
  .groupBy('group')
  .map((emojiInfos, group) => ({ group, emojiInfos }))
  .value();

const searchQuery = useDebouncedRef('', 500);

const { searchResult } = useFuzzySearch({
  search: searchQuery,
  data: emojis,
  options: {
    keys: ['group', { name: 'title', weight: 3 }, { name: 'words', weight: 2 }, 'name', 'keywords', 'unicode', 'codePoints', 'emoji'],
    threshold: 0.3,
    useExtendedSearch: true,
    isCaseSensitive: false,
  },
});
</script>

<template>
  <div mx-auto max-w-2400px important:flex-1>
    <div flex items-center gap-3>
      <c-input-text
        v-model:value="searchQuery"
        placeholder="이모지 찾기 (예: 하트, 케이크, 새해)"
        mx-auto max-w-600px
      >
        <template #prefix>
          <icon-mdi-search mr-6px color-black op-70 dark:color-white />
        </template>
      </c-input-text>
    </div>

    <div v-if="searchQuery.trim().length > 0">
      <div
        v-if="searchResult.length === 0"
        mt-4
        text-20px
        font-bold
      >
        찾은 이모지가 없습니다. 짧은 낱말로 다시 찾아 보세요.
      </div>

      <div v-else>
        <div mt-4 text-20px font-bold>
          찾은 이모지 {{ searchResult.length }}개
        </div>

        <emoji-grid :emoji-infos="searchResult" />
      </div>
    </div>

    <div
      v-for="{ group, emojiInfos } in emojisGroups"
      v-else
      :key="group"
    >
      <div mt-4 text-20px font-bold>
        {{ group }}
      </div>

      <emoji-grid :emoji-infos="emojiInfos" />
    </div>
  </div>
</template>
