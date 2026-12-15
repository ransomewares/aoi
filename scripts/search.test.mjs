import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const src=readFileSync(new URL('../web/search.js', import.meta.url),'utf8')
const search=runInNewContext(src+'\nlibrarySearch')
const songs=[
 {title:'Future Cake (Edit)',artist:'DJ Test',mapper:'YUC’e',setId:1201},
 {title:'Futuré Cake',artist:"YUC'e",mapper:'yoshi',setId:12,alt:'42 43'},
 {title:'Утро',artist:'Сон',setId:9},
 {title:'雨が降る',artist:'あおい',setId:75},
 {title:'Cake',artist:'Future',setId:17}
]
songs.forEach(search.index)
const ids=query=>Array.from(search.run(songs,query),t=>t.setId)
test('Title, artist and prefix are ranked without reordering the library',()=>{
 assert.deepEqual(ids('cake'),[17,1201,12])
 assert.deepEqual(ids('YUCE'),[12,1201])
 assert.deepEqual(ids('future cake'),[12,17,1201])
 assert.deepEqual(ids('cake yoshi'),[12])
 assert.deepEqual(ids('futurecake'),[1201,12,17])
 assert.deepEqual(ids(''),[1201,12,9,75,17])
})
test('Keyboard fallback works in both directions and keeps non-Latin text',()=>{
 assert.deepEqual(ids('агегку сфлу'),ids('future cake'))
 assert.deepEqual(ids('enhj'),[9])
 assert.deepEqual(ids('雨が'),[75])
 assert.deepEqual(ids('雨か'),[])
})
test('Map links and explicit set numbers have exact boundaries',()=>{
 assert.deepEqual(ids('#12'),[12])
 assert.deepEqual(ids('https://osu.ppy.sh/beatmapsets/12#osu/43'),[12])
 assert.deepEqual(ids('osu.ppy.sh/b/43'),[12])
 assert.deepEqual(ids('https://osu.ppy.sh/beatmaps/4'),[])
 assert.deepEqual(ids('https://osu.ppy.sh/s/1201'),[1201])
})
