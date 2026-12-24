/** PREVIEW ONLY: applies the chosen spacing proposal before the first paint; ?jarak=a|b|c picks one. */
export const spaceScript = `try{var q=new URLSearchParams(location.search).get('jarak');if(q!==null)localStorage.setItem('cgi-space',/^[abc]$/.test(q)?q:'');var s=localStorage.getItem('cgi-space');if(s)document.documentElement.dataset.space=s}catch(e){}`;
