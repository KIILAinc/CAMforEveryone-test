const React=require('react'),render=require('react-dom/server').renderToStaticMarkup,Editor=require('./app/page.tsx').default,j=require('./target.json'),{validate}=require('./lib/cam.ts')
for(let job of [j,{...j,ops:{}}]){validate(job); console.log(render(React.createElement(Editor,{job,edit(){},log(){}})).length)}
