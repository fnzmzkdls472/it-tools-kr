import { defineStore } from 'pinia';
import _ from 'lodash';
import type { PaletteOption } from './command-palette.types';
import { useToolStore } from '@/tools/tools.store';
import { useFuzzySearch } from '@/composable/fuzzySearch';
import { useStyleStore } from '@/stores/style.store';

import SunIcon from '~icons/mdi/white-balance-sunny';
import DiceIcon from '~icons/mdi/dice-5';
import InfoIcon from '~icons/mdi/information-outline';
import TableIcon from '~icons/mdi/table-large';

const excelOptions: PaletteOption[] = [
  { name: '월말 거래명세서 엑셀', path: '/excel/monthly-statement', keywords: ['거래명세서', '명세서', '월말', '양식'] },
  { name: '견적서와 거래명세서 엑셀', path: '/excel/quote', keywords: ['견적서', '거래명세서', '양식'] },
  { name: '매출과 지출 장부 엑셀', path: '/excel/ledger', keywords: ['장부', '매출', '지출', '양식'] },
  { name: '재고장 엑셀', path: '/excel/stock', keywords: ['재고', '재고관리', '양식'] },
].map(({ path, ...option }) => ({
  ...option,
  description: '무료 엑셀 파일을 받는 쪽',
  category: '무료 엑셀',
  icon: TableIcon,
  action: () => window.location.assign(path),
}));

export const useCommandPaletteStore = defineStore('command-palette', () => {
  const toolStore = useToolStore();
  const styleStore = useStyleStore();
  const router = useRouter();
  const searchPrompt = ref('');

  const toolsOptions = toolStore.tools.map(tool => ({
    ...tool,
    to: tool.path,
    toolCategory: tool.category,
    category: '도구',
  }));

  const searchOptions: PaletteOption[] = [
    ...toolsOptions,
    ...excelOptions,
    {
      name: '아무 도구나 열기',
      description: '도구 하나를 골라 엽니다.',
      action: () => {
        const { path } = _.sample(toolStore.tools)!;
        router.push(path);
      },
      icon: DiceIcon,
      category: '도구',
      keywords: ['random', 'tool', 'pick', 'choose', 'select'],
      closeOnSelect: true,
    },
    {
      name: '어두운 화면 켜고 끄기',
      description: '화면 바탕을 어둡게 또는 밝게 바꿉니다.',
      action: () => styleStore.toggleDark(),
      icon: SunIcon,
      category: '설정',
      keywords: ['dark', 'theme', 'toggle', 'mode', 'light', 'system'],
    },
    {
      name: '사이트 소개',
      description: '이 사이트를 누가 만들었는지 봅니다.',
      to: '/about',
      category: '안내',
      keywords: ['about', 'learn', 'more', 'info', 'information'],
      icon: InfoIcon,
    },
  ];

  const { searchResult } = useFuzzySearch({
    search: searchPrompt,
    data: searchOptions,
    options: {
      keys: [{ name: 'name', weight: 2 }, 'description', 'keywords', 'category'],
      threshold: 0.3,
    },
  });

  const filteredSearchResult = computed(() =>
    _.chain(searchResult.value).groupBy('category').mapValues(categoryOptions => _.take(categoryOptions, 5)).value());

  return {
    filteredSearchResult,
    searchPrompt,
  };
});
