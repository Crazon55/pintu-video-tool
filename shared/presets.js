// One entry per page. To add a page, add a line here: the preview, the export
// and the page picker all read from this list.
//
// layout     card: logo, hook and video stacked on black
//            news: full-screen video with the hook over a fade at the bottom
// highlight  how *starred* words look: color, box or gradient
// ratio      shape of the video window (card only)

export const PRESETS = [
  { id: 'page-a', name: 'Page A', layout: 'card', font: 'poppins', highlight: 'color', colors: ['#ff7c4d'], ratio: '16:9' },
  { id: 'page-b', name: 'Page B', layout: 'news', font: 'anton', highlight: 'color', colors: ['#ffd23f'], uppercase: true },
  { id: 'page-c', name: 'Page C', layout: 'card', font: 'inter', highlight: 'gradient', colors: ['#4bc0d9', '#8ee27a'], ratio: '1:1' },
  { id: 'page-d', name: 'Page D', layout: 'news', font: 'montserrat', highlight: 'box', colors: ['#e5484d'] },
  { id: 'page-e', name: 'Page E', layout: 'card', font: 'playfair', highlight: 'color', colors: ['#e8b86d'], ratio: '4:5' },
  { id: 'page-f', name: 'Page F', layout: 'news', font: 'playfair', highlight: 'gradient', colors: ['#ffb199', '#ff5f6d'] },
  { id: 'page-g', name: 'Page G', layout: 'card', font: 'anton', highlight: 'box', colors: ['#3e63dd'], ratio: '16:9', uppercase: true },
  { id: 'page-h', name: 'Page H', layout: 'news', font: 'inter', highlight: 'color', colors: ['#5eead4'] },
  { id: 'page-i', name: 'Page I', layout: 'card', font: 'montserrat', highlight: 'gradient', colors: ['#c084fc', '#f472b6'], ratio: '6:5' },
  { id: 'page-j', name: 'Page J', layout: 'news', font: 'poppins', highlight: 'box', colors: ['#12a594'] },
  { id: 'page-k', name: 'Page K', layout: 'card', font: 'inter', highlight: 'color', colors: ['#a3e635'], ratio: '16:9' },
  { id: 'page-l', name: 'Page L', layout: 'news', font: 'anton', highlight: 'box', colors: ['#d6409f'], uppercase: true },
];

export const FONT_FILES = {
  inter: 'Inter-Bold.ttf',
  poppins: 'Poppins-Bold.ttf',
  montserrat: 'Montserrat-Bold.ttf',
  playfair: 'PlayfairDisplay-Bold.ttf',
  anton: 'Anton-Regular.ttf',
  handle: 'Inter-Regular.ttf',
};

export const DEFAULT_EDIT = { hook: '', fontScale: 1, zoom: 1, x: 50, y: 50 };
