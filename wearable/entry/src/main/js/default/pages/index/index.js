export default {
  data: {
    status: 'READY'
  },
  onInit() {
    console.info('CaffeineLab v4: page onInit');
  },
  onShow() {
    console.info('CaffeineLab v4: page onShow');
  },
  onTest() {
    this.status = 'OK';
    console.info('CaffeineLab v4: test pressed');
  }
};
