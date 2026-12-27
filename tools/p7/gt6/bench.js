import file from '@system.file';
import router from '@system.router';
import {fixture} from '../../common/fixture';

var cancel;
export default {
  data:{status:'Synthetic data only',detail:'No personal entries',ready:false,choice:null},
  onDestroy() { if (cancel) cancel(); },
  select(n) {
    if (cancel) return;
    this.choice=n;
    this.ready=false;
    this.status='Reset TEST to '+n+'?';
    this.detail='Confirm with RESET';
  },
  zero() {this.select(0);},
  year() {this.select(1825);},
  five() {this.select(9125);},
  reset() {if (this.choice!==null) this.run(this.choice);},
  verify() {this.run(null);},
  run(n) {
    if (cancel) return;
    this.choice=null;
    this.ready=false;
    this.status='TEST busy';
    this.detail='Keep open';
    const page=this;
    cancel=fixture(file,function(fn,ms){return setTimeout(fn,ms);},function(id){clearTimeout(id);},
      n,Date.now(),function(error,v){
        cancel=null;
        page.ready=!!v;
        page.status=v?v.state+' '+v.count+' / '+v.total+' mg':error || 'No fixture';
        page.detail=v?'Last ID '+v.last+' / '+v.size:'Do not open';
      });
  },
  open() {if (this.ready) router.replace({uri:'pages/index/index'});}
};
