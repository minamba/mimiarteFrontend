import { connect } from 'react-redux';
import { BaseApp } from '../components';

function mapStateToProps(state) {
  return {
    app: state.app,
    // artwork: state.artwork,
  };
}

export const AppContainer = connect(mapStateToProps)(BaseApp);
export default AppContainer;
