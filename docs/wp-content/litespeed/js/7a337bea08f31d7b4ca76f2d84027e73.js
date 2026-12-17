(function(){'use strict';function isNumberInput(el){return!!el&&el.tagName==='INPUT'&&el.type==='number'}
function isAnswerBox(el){if(!isNumberInput(el))return!1;if(el.hasAttribute('data-answer'))return!0;return/practice-input|answer|quiz/i.test(el.id||'')}
document.addEventListener('wheel',function(e){var el=e.target;if(isNumberInput(el)&&document.activeElement===el)el.blur();},{capture:!0,passive:!0});document.addEventListener('keydown',function(e){if((e.key==='ArrowUp'||e.key==='ArrowDown')&&isAnswerBox(e.target)){e.preventDefault()}},!0)})()
;